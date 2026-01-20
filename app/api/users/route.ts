import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import type { NewUser } from '@/lib/db/schema';
import bcrypt from 'bcryptjs';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-users')) {
    return apiError('Forbidden', 403);
  }

  try {
    const allUsers = await db.select({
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
    }).from(users);
    return apiSuccess(allUsers);
  } catch (error) {
    console.error('Error fetching users:', error);
    return apiError('Failed to fetch users', 500);
  }
}

/**
 * POST /api/users
 * Create a new user
 * 
 * SECURITY: Only administrators with 'manage-users' permission can create users.
 * Public registration is disabled - all users must be created by admins.
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Only users with 'manage-users' permission (super-admin, it-admin) can create users
  if (!hasPermission(context.userRole, 'manage-users')) {
    return apiError('Forbidden: Only administrators can create users', 403);
  }

  const body = await parseJsonBody<Omit<NewUser, 'id' | 'createdAt' | 'updatedAt'>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  // Validate required fields
  if (!body.email || !body.password || !body.role) {
    return apiError('Missing required fields: email, password, role', 400);
  }

  try {
    // Hash password
    const hashedPassword = await bcrypt.hash(body.password, 10);

    const result = await db
      .insert(users)
      .values({
        email: body.email,
        password: hashedPassword,
        name: body.name,
        role: body.role,
        department: body.department,
        phone: body.phone,
        address: body.address,
        country: body.country,
        city: body.city,
        approvalLimit: body.approvalLimit,
        managerId: body.managerId,
        isActive: body.isActive ?? true,
        image: body.image,
        emailVerified: body.emailVerified,
        lastLogin: body.lastLogin,
      })
      .returning();

    // Handle result - .returning() should always return an array
    const newUser = Array.isArray(result) ? result[0] : (result as any)[0];
    
    if (!newUser) {
      return apiError('Failed to create user', 500);
    }

    // Remove password from response
    const { password, ...userWithoutPassword } = newUser;

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'user',
      entityId: newUser.id,
      ...metadata,
    });

    return apiSuccess(userWithoutPassword, 201);
  } catch (error) {
    console.error('Error creating user:', error);
    return apiError('Failed to create user', 500);
  }
}
