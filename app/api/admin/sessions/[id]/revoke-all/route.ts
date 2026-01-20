import { NextRequest } from 'next/server';
import { apiError, apiSuccess, requireAuth } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { revokeAllUserSessions } from '@/lib/session-manager';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

/**
 * POST /api/admin/sessions/[id]/revoke-all
 * Revoke all sessions for a specific user (admin only)
 *
 * Note: `[id]` here refers to the target user id.
 * This route is under the same dynamic segment as `/api/admin/sessions/[id]`
 * to comply with Next.js routing rules (consistent slug name).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-users')) {
    return apiError('Forbidden: Only administrators can revoke user sessions', 403);
  }

  try {
    const { id } = await params;
    const userId = id;

    await revokeAllUserSessions(userId);

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'ADMIN_FORCED_LOGOUT',
      entityType: 'user',
      entityId: userId,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        targetUserId: userId,
        reason: 'admin_revoked_all_sessions',
      },
    });

    return apiSuccess({ message: 'All sessions revoked successfully' });
  } catch (error) {
    console.error('Error revoking all sessions:', error);
    return apiError('Failed to revoke sessions', 500);
  }
}

