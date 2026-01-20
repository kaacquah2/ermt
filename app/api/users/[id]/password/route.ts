import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import bcrypt from 'bcryptjs';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  const { id } = await params;

  // Users can change their own password, admins can change any
  const isSelf = id === context.userId;
  const isAdmin = hasPermission(context.userRole, 'manage-users');

  if (!isSelf && !isAdmin) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<{ newPassword: string; currentPassword?: string }>(request);
  if (!body || !body.newPassword) {
    return apiError('Missing newPassword', 400);
  }

  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (!user) {
      return apiError('User not found', 404);
    }

    // If user is changing their own password, verify current password
    if (isSelf && !isAdmin) {
      if (!body.currentPassword) {
        return apiError('Current password required', 400);
      }
      const isValid = await bcrypt.compare(body.currentPassword, user.password);
      if (!isValid) {
        return apiError('Current password is incorrect', 401);
      }
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(body.newPassword, 10);

    await db
      .update(users)
      .set({
        password: hashedPassword,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id));

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'change-password',
      entityType: 'user',
      entityId: id,
      ...metadata,
    });

    return apiSuccess({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Error changing password:', error);
    return apiError('Failed to change password', 500);
  }
}
