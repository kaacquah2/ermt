import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { notifications } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-notifications')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [notification] = await db
      .select()
      .from(notifications)
      .where(and(
        eq(notifications.id, id),
        eq(notifications.userId, context.userId)
      ))
      .limit(1);

    if (!notification) {
      return apiError('Notification not found', 404);
    }

    return apiSuccess(notification);
  } catch (error) {
    console.error('Error fetching notification:', error);
    return apiError('Failed to fetch notification', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-notifications')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;
  const body = await parseJsonBody<{ isRead?: boolean }>(request);

  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    const updateData: any = {};
    if (body.isRead !== undefined) {
      updateData.isRead = body.isRead;
      if (body.isRead) {
        updateData.readAt = new Date();
      } else {
        updateData.readAt = null;
      }
    }

    const [updated] = await db
      .update(notifications)
      .set(updateData)
      .where(and(
        eq(notifications.id, id),
        eq(notifications.userId, context.userId)
      ))
      .returning();

    if (!updated) {
      return apiError('Notification not found', 404);
    }

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating notification:', error);
    return apiError('Failed to update notification', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-notifications')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [deleted] = await db
      .delete(notifications)
      .where(and(
        eq(notifications.id, id),
        eq(notifications.userId, context.userId)
      ))
      .returning();

    if (!deleted) {
      return apiError('Notification not found', 404);
    }

    return apiSuccess({ message: 'Notification deleted' });
  } catch (error) {
    console.error('Error deleting notification:', error);
    return apiError('Failed to delete notification', 500);
  }
}
