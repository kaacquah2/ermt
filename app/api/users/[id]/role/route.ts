import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import { isUserRole } from '@/lib/roles';
import { requireStepUpAuth } from '@/lib/security-escalation';
import { getAuthSessionTokenFromCookies } from '@/lib/auth-cookies';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-users')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<{ role: string }>(request);
  if (!body || !body.role) {
    return apiError('Missing role', 400);
  }

  if (!isUserRole(body.role)) {
    return apiError('Invalid role', 400);
  }

  // Step-up authentication is mandatory for role changes (privilege escalation guard)
  const sessionToken = getAuthSessionTokenFromCookies(request.cookies);
  if (!sessionToken) {
    return apiError('No active session found', 401);
  }

  const stepUp = await requireStepUpAuth(sessionToken, 'change_user_role');
  if (stepUp.requiresStepUp && !stepUp.hasElevation) {
    return apiError('Step-up authentication required to change user roles', 428);
  }

  try {
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (!existing) {
      return apiError('User not found', 404);
    }

    const [updated] = await db
      .update(users)
      .set({
        role: body.role as any,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();

    const { password, ...userWithoutPassword } = updated;

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update-role',
      entityType: 'user',
      entityId: id,
      metadata: {
        ...metadata,
        oldRole: existing.role,
        newRole: body.role,
      },
    });

    return apiSuccess(userWithoutPassword);
  } catch (error) {
    console.error('Error updating user role:', error);
    return apiError('Failed to update user role', 500);
  }
}
