import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { createAndSendOTP } from '@/lib/otp-manager';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { getRequestMetadata } from '@/lib/audit';
import { createAuditLog } from '@/lib/audit';

/**
 * POST /api/auth/step-up/request
 * Request step-up authentication OTP
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const body = await request.json();
    const { actionId, reason } = body;

    // Get user email
    const user = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, context.userId))
      .limit(1);

    if (user.length === 0) {
      return apiError('User not found', 404);
    }

    // Generate and send OTP
    const { code, expiresAt } = await createAndSendOTP(
      context.userId,
      user[0].email,
      'step_up_auth',
      actionId
    );

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'STEP_UP_AUTH_REQUESTED',
      entityType: 'session',
      entityId: context.userId,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        actionId,
        reason,
      },
    });

    return apiSuccess({
      message: 'Step-up authentication OTP sent',
      expiresAt,
    });
  } catch (error) {
    console.error('Error requesting step-up auth:', error);
    return apiError('Failed to request step-up authentication', 500);
  }
}
