import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { notifications } from '@/lib/db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import type { NewNotification } from '@/lib/db/schema';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-notifications')) {
    return apiError('Forbidden', 403);
  }

  try {
    const url = new URL(request.url);
    const unreadOnly = url.searchParams.get('unread') === 'true';
    const limit = parseInt(url.searchParams.get('limit') || '50');

    let query = db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, context.userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit);

    if (unreadOnly) {
      query = db
        .select()
        .from(notifications)
        .where(and(
          eq(notifications.userId, context.userId),
          eq(notifications.isRead, false)
        ))
        .orderBy(desc(notifications.createdAt))
        .limit(limit);
    }

    const userNotifications = await query;
    return apiSuccess(userNotifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return apiError('Failed to fetch notifications', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-notifications')) {
    return apiError('Forbidden', 403);
  }

  // Allow system to create notifications for users (e.g., from other API routes)
  // In production, you might want to restrict this to system/service accounts
  const body = await parseJsonBody<Omit<NewNotification, 'userId'> & { userId?: string }>(request);
  if (!body || !body.title || !body.message) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Only privileged roles can create notifications for other users.
    const requestedUserId = body.userId;
    const targetUserId = requestedUserId || context.userId;
    if (requestedUserId && requestedUserId !== context.userId) {
      if (!hasPermission(context.userRole, 'manage-users')) {
        return apiError('Forbidden', 403);
      }
    }
    
    const [newNotification] = await db
      .insert(notifications)
      .values({
        ...body,
        userId: targetUserId,
      })
      .returning();

    return apiSuccess(newNotification, 201);
  } catch (error) {
    console.error('Error creating notification:', error);
    return apiError('Failed to create notification', 500);
  }
}
