import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { tasks } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-tasks')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
    if (!task) return apiError('Task not found', 404);

    // Basic access control: assignee/creator can view; Super Admin can view all
    if (
      context.userRole !== 'Super Admin' &&
      task.createdBy !== context.userId &&
      task.assigneeUserId !== context.userId &&
      task.assigneeRole !== context.userRole
    ) {
      return apiError('Forbidden', 403);
    }

    return apiSuccess(task);
  } catch (error) {
    console.error('Error fetching task:', error);
    return apiError('Failed to fetch task', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-task')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<Partial<{
    title: string;
    description: string | null;
    status: 'open' | 'in_progress' | 'blocked' | 'done' | 'cancelled';
    priority: 'low' | 'medium' | 'high' | 'critical';
    dueAt: string | null;
    assigneeUserId: string | null;
    assigneeRole: string | null;
    assigneeDepartment: string | null;
    entityType: string | null;
    entityId: string | null;
    metadata: Record<string, any> | null;
  }>>(request);

  if (!body) return apiError('Invalid request body', 400);

  try {
    const [existing] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
    if (!existing) return apiError('Task not found', 404);

    // Only creator/assignee can edit (or Super Admin)
    const canEdit =
      context.userRole === 'Super Admin' ||
      existing.createdBy === context.userId ||
      existing.assigneeUserId === context.userId;
    if (!canEdit) return apiError('Forbidden', 403);

    const nextStatus = body.status ?? existing.status;
    const completedAt =
      nextStatus === 'done' && existing.completedAt == null ? new Date() : undefined;
    const startedAt =
      nextStatus === 'in_progress' && existing.startedAt == null ? new Date() : undefined;

    const [updated] = await db
      .update(tasks)
      .set({
        title: body.title ?? undefined,
        description: body.description ?? undefined,
        status: (body.status as any) ?? undefined,
        priority: (body.priority as any) ?? undefined,
        dueAt: body.dueAt ? new Date(body.dueAt) : body.dueAt === null ? null : undefined,
        assigneeUserId: body.assigneeUserId ?? undefined,
        assigneeRole: (body.assigneeRole as any) ?? undefined,
        assigneeDepartment: (body.assigneeDepartment as any) ?? undefined,
        entityType: body.entityType ?? undefined,
        entityId: body.entityId ?? undefined,
        metadata: (body.metadata as any) ?? undefined,
        ...(startedAt ? { startedAt } : {}),
        ...(completedAt ? { completedAt } : {}),
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, id))
      .returning();

    if (!updated) return apiError('Failed to update task', 500);

    const reqMeta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'TASK_UPDATE',
      entityType: 'task',
      entityId: id,
      changes: trackChanges(existing as any, body as any),
      metadata: {
        statusFrom: existing.status,
        statusTo: updated.status,
      },
      ...reqMeta,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating task:', error);
    return apiError('Failed to update task', 500);
  }
}

