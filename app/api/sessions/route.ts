import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { getUserSessions, revokeSession, revokeAllUserSessions } from '@/lib/session-manager';
import { getRequestMetadata } from '@/lib/audit';
import { createAuditLog } from '@/lib/audit';
import { getAuthSessionTokenFromCookies } from '@/lib/auth-cookies';

/**
 * GET /api/sessions
 * Get current user's active sessions
 */
export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const sessions = await getUserSessions(context.userId);
    return apiSuccess(sessions);
  } catch (error) {
    console.error('Error fetching sessions:', error);
    return apiError('Failed to fetch sessions', 500);
  }
}

/**
 * DELETE /api/sessions/[id]
 * Revoke a specific session
 */
export async function DELETE(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('id');
    const revokeAll = searchParams.get('all') === 'true';

    const metadata = getRequestMetadata(request);

    if (revokeAll) {
      // Revoke all sessions except current
      const sessionToken = getAuthSessionTokenFromCookies(request.cookies);
      
      await revokeAllUserSessions(context.userId, sessionToken ?? undefined);
      
      await createAuditLog({
        userId: context.userId,
        action: 'SESSION_REVOKED',
        entityType: 'session',
        entityId: 'all',
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        metadata: { reason: 'user_revoked_all' },
      });

      return apiSuccess({ message: 'All sessions revoked successfully' });
    }

    if (!sessionId) {
      return apiError('Session ID is required', 400);
    }

    // Get session to verify ownership
    const sessions = await getUserSessions(context.userId);
    const targetSession = sessions.find(s => s.id === sessionId);

    if (!targetSession) {
      return apiError('Session not found or access denied', 404);
    }

    await revokeSession(targetSession.sessionToken);

    await createAuditLog({
      userId: context.userId,
      action: 'SESSION_REVOKED',
      entityType: 'session',
      entityId: sessionId,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: { reason: 'user_revoked' },
    });

    return apiSuccess({ message: 'Session revoked successfully' });
  } catch (error) {
    console.error('Error revoking session:', error);
    return apiError('Failed to revoke session', 500);
  }
}
