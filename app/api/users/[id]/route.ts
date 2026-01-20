import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import bcrypt from 'bcryptjs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  const { id } = await params;

  // Users can view their own profile, admins can view any
  if (id !== context.userId && !hasPermission(context.userRole, 'manage-users')) {
    return apiError('Forbidden', 403);
  }

  try {
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        image: users.image,
        role: users.role,
        department: users.department,
        phone: users.phone,
        address: users.address,
        country: users.country,
        city: users.city,
        approvalLimit: users.approvalLimit,
        managerId: users.managerId,
        isActive: users.isActive,
        lastLogin: users.lastLogin,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        // Don't return password
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (!user) {
      return apiError('User not found', 404);
    }

    return apiSuccess(user);
  } catch (error) {
    console.error('Error fetching user:', error);
    return apiError('Failed to fetch user', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  const { id } = await params;

  // Users can update their own profile (limited fields), admins can update any
  const isSelf = id === context.userId;
  const isAdmin = hasPermission(context.userRole, 'manage-users');

  if (!isSelf && !isAdmin) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<Partial<typeof users.$inferInsert>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  // Non-admins can only update certain fields
  if (!isAdmin) {
    const allowedFields = ['name', 'phone', 'address', 'country', 'city', 'image'];
    const restrictedFields = Object.keys(body).filter(key => !allowedFields.includes(key));
    if (restrictedFields.length > 0) {
      return apiError(`You cannot update: ${restrictedFields.join(', ')}`, 403);
    }
  }

  try {
    // Get existing user for audit log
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
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();

    // Remove password from response
    const { password, ...userWithoutPassword } = updated;

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'user',
      entityId: id,
      changes: trackChanges(existing, body),
      ...metadata,
    });

    return apiSuccess(userWithoutPassword);
  } catch (error) {
    console.error('Error updating user:', error);
    return apiError('Failed to update user', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-users')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  // Prevent self-deletion
  if (id === context.userId) {
    return apiError('Cannot delete your own account', 400);
  }

  try {
    // Soft delete - set isActive to false instead of actually deleting
    const [updated] = await db
      .update(users)
      .set({
        isActive: false,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();

    if (!updated) {
      return apiError('User not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'user',
      entityId: id,
      ...metadata,
    });

    return apiSuccess({ message: 'User deactivated successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    return apiError('Failed to delete user', 500);
  }
}
