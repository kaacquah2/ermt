import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { reminders } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const { id } = await params;
    const body = await parseJsonBody<Partial<{
      message: string;
      dueDate: string;
      priority: string;
      isCompleted: boolean;
    }>>(request);
    
    if (!body) {
      return apiError('Invalid request body', 400);
    }

    const updateData: any = {};
    if (body.message !== undefined) updateData.message = body.message;
    if (body.dueDate !== undefined) updateData.dueDate = new Date(body.dueDate);
    if (body.priority !== undefined) updateData.priority = body.priority;
    if (body.isCompleted !== undefined) {
      updateData.isCompleted = body.isCompleted;
      if (body.isCompleted) {
        updateData.completedAt = new Date();
      } else {
        updateData.completedAt = null;
      }
    }
    updateData.updatedAt = new Date();

    const [updated] = await db
      .update(reminders)
      .set(updateData)
      .where(and(
        eq(reminders.id, id),
        eq(reminders.userId, context.userId)
      ))
      .returning();

    if (!updated) {
      return apiError('Reminder not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'reminder',
      entityId: id,
      ...metadata,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating reminder:', error);
    return apiError('Failed to update reminder', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const { id } = await params;

    const [deleted] = await db
      .delete(reminders)
      .where(and(
        eq(reminders.id, id),
        eq(reminders.userId, context.userId)
      ))
      .returning();

    if (!deleted) {
      return apiError('Reminder not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'reminder',
      entityId: id,
      ...metadata,
    });

    return apiSuccess({ message: 'Reminder deleted' });
  } catch (error) {
    console.error('Error deleting reminder:', error);
    return apiError('Failed to delete reminder', 500);
  }
}
