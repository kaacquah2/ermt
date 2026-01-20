import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { revokeSession } from '@/lib/session-manager';
import { getRequestMetadata } from '@/lib/audit';
import { createAuditLog } from '@/lib/audit';
import { db } from '@/lib/proxy';
import { sessions } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

/**
 * DELETE /api/admin/sessions/[id]
 * Force logout user by revoking session (admin only)
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-users')) {
    return apiError('Forbidden: Only administrators can force logout users', 403);
  }

  const { id } = await params;

  try {
    // Get session to verify it exists
    const session = await db
      .select()
      .from(sessions)
      .where(eq(sessions.id, id))
      .limit(1);

    if (session.length === 0) {
      return apiError('Session not found', 404);
    }

    await revokeSession(session[0].sessionToken);

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'ADMIN_FORCED_LOGOUT',
      entityType: 'session',
      entityId: id,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        targetUserId: session[0].userId,
        targetSessionId: id,
      },
    });

    return apiSuccess({ message: 'Session revoked successfully' });
  } catch (error) {
    console.error('Error revoking session:', error);
    return apiError('Failed to revoke session', 500);
  }
}
