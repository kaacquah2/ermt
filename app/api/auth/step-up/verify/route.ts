import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { verifyOTP } from '@/lib/otp-manager';
import { db } from '@/lib/proxy';
import { sessionElevations, sessions } from '@/lib/db/schema';
import { eq, and, gt } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';
import { getRequestMetadata } from '@/lib/audit';
import { createAuditLog } from '@/lib/audit';
import { getAuthSessionTokenFromCookies } from '@/lib/auth-cookies';

/**
 * POST /api/auth/step-up/verify
 * Verify step-up OTP and create session elevation
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const body = await request.json();
    const { otp, actionId, reason, elevatedRole } = body;

    if (!otp) {
      return apiError('OTP is required', 400);
    }

    // Verify OTP
    const isValid = await verifyOTP(
      context.userId,
      otp,
      'step_up_auth',
      actionId
    );

    if (!isValid) {
      const metadata = getRequestMetadata(request);
      await createAuditLog({
        userId: context.userId,
        action: 'STEP_UP_AUTH_FAILED',
        entityType: 'session',
        entityId: context.userId,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        metadata: { reason: 'invalid_otp', actionId },
      });
      return apiError('Invalid or expired OTP code', 400);
    }

    // Get current session token from cookies (supports Auth.js and legacy names)
    const sessionToken = getAuthSessionTokenFromCookies(request.cookies);

    if (!sessionToken) {
      return apiError('No active session found', 401);
    }

    // Find session in database
    const dbSession = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.sessionToken, sessionToken),
          eq(sessions.userId, context.userId),
        )
      )
      .limit(1);

    if (dbSession.length === 0) {
      return apiError('Session not found', 404);
    }

    // Create session elevation (5-10 minutes)
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10); // 10 minutes elevation

    await db.insert(sessionElevations).values({
      sessionId: dbSession[0].id,
      userId: context.userId,
      elevatedRole: elevatedRole || undefined,
      reason: reason || 'Step-up authentication',
      expiresAt,
    });

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'STEP_UP_AUTH_VERIFIED',
      entityType: 'session',
      entityId: dbSession[0].id,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        actionId,
        reason,
        elevatedRole,
        expiresAt: expiresAt.toISOString(),
      },
    });

    return apiSuccess({
      message: 'Step-up authentication successful',
      elevationExpiresAt: expiresAt,
    });
  } catch (error) {
    console.error('Error verifying step-up auth:', error);
    return apiError('Failed to verify step-up authentication', 500);
  }
}

/**
 * GET /api/auth/step-up/status
 * Check if session has active elevation
 */
export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const sessionToken = getAuthSessionTokenFromCookies(request.cookies);

    if (!sessionToken) {
      return apiSuccess({ hasElevation: false });
    }

    // Find session in database
    const dbSession = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.sessionToken, sessionToken),
          eq(sessions.userId, context.userId),
        )
      )
      .limit(1);

    if (dbSession.length === 0) {
      return apiSuccess({ hasElevation: false });
    }

    // Check for active elevation
    const now = new Date();
    const elevation = await db
      .select()
      .from(sessionElevations)
      .where(
        and(
          eq(sessionElevations.sessionId, dbSession[0].id),
          gt(sessionElevations.expiresAt, now)
        )
      )
      .limit(1);

    return apiSuccess({
      hasElevation: elevation.length > 0,
      elevation: elevation.length > 0 ? {
        elevatedRole: elevation[0].elevatedRole,
        reason: elevation[0].reason,
        expiresAt: elevation[0].expiresAt,
      } : null,
    });
  } catch (error) {
    console.error('Error checking step-up status:', error);
    return apiError('Failed to check step-up status', 500);
  }
}
