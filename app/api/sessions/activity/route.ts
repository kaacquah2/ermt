import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { updateSessionActivity } from '@/lib/session-manager';
import { getAuthSessionTokenFromCookies } from '@/lib/auth-cookies';
import { db } from '@/lib/proxy';
import { sessions } from '@/lib/db/schema';
import { eq, and, gt, isNull } from 'drizzle-orm';

/**
 * POST /api/sessions/activity
 * Update session activity (heartbeat)
 * Called periodically by frontend to keep session alive
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    // Get session token from cookies (supports Auth.js and legacy names)
    const sessionToken = getAuthSessionTokenFromCookies(request.cookies);

    if (!sessionToken) {
      return apiError('No active session', 401);
    }

    // Find session in database
    const dbSession = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.sessionToken, sessionToken),
          eq(sessions.userId, context.userId),
          gt(sessions.expires, new Date()),
          isNull(sessions.revokedAt)
        )
      )
      .limit(1);

    if (dbSession.length === 0) {
      // Session not found in our database - might be a new login
      // This is okay, we'll create it on next request or let it be created elsewhere
      return apiSuccess({ message: 'Session activity updated' });
    }

    const isActive = await updateSessionActivity(sessionToken);

    if (!isActive) {
      return apiError('Session expired or revoked', 401);
    }

    return apiSuccess({ message: 'Session activity updated' });
  } catch (error) {
    console.error('Error updating session activity:', error);
    return apiError('Failed to update session activity', 500);
  }
}
