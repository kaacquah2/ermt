import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { tasks } from '@/lib/db/schema';
import { and, desc, eq, isNull, or } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-tasks')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status'); // open|in_progress|blocked|done|cancelled
    const scope = searchParams.get('scope') || 'mine'; // mine|role|all

    const filters: any[] = [];

    if (status) {
      filters.push(eq(tasks.status, status as any));
    }

    // Default: a user sees tasks assigned to them or their role queue.
    // "all" is reserved for Super Admin for now.
    if (scope === 'all') {
      if (context.userRole !== 'Super Admin') {
        return apiError('Forbidden', 403);
      }
    } else if (scope === 'role') {
      filters.push(
        and(
          isNull(tasks.assigneeUserId),
          eq(tasks.assigneeRole, context.userRole as any)
        )
      );
    } else {
      filters.push(
        or(
          eq(tasks.assigneeUserId, context.userId),
          and(isNull(tasks.assigneeUserId), eq(tasks.assigneeRole, context.userRole as any))
        )
      );
    }

    const data =
      filters.length > 0
        ? await db.select().from(tasks).where(and(...filters)).orderBy(desc(tasks.updatedAt))
        : await db.select().from(tasks).orderBy(desc(tasks.updatedAt));

    return apiSuccess(data);
  } catch (error) {
    console.error('Error fetching tasks:', error);
    return apiError('Failed to fetch tasks', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-task')) {
    return apiError('Forbidden', 403);
  }

  try {
    const body = await parseJsonBody<{
      title: string;
      description?: string | null;
      priority?: 'low' | 'medium' | 'high' | 'critical';
      dueAt?: string | null;
      assigneeUserId?: string | null;
      assigneeRole?: string | null;
      assigneeDepartment?: string | null;
      entityType?: string | null;
      entityId?: string | null;
      metadata?: Record<string, any> | null;
    }>(request);

    if (!body?.title) {
      return apiError('Missing required field: title', 400);
    }

    const [created] = await db
      .insert(tasks)
      .values({
        title: body.title,
        description: body.description ?? undefined,
        priority: (body.priority as any) ?? 'medium',
        dueAt: body.dueAt ? new Date(body.dueAt) : undefined,
        assigneeUserId: body.assigneeUserId ?? undefined,
        assigneeRole: (body.assigneeRole as any) ?? undefined,
        assigneeDepartment: (body.assigneeDepartment as any) ?? undefined,
        entityType: body.entityType ?? undefined,
        entityId: body.entityId ?? undefined,
        metadata: (body.metadata as any) ?? undefined,
        createdBy: context.userId,
        updatedAt: new Date(),
      })
      .returning();

    if (!created) {
      return apiError('Failed to create task', 500);
    }

    const reqMeta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'TASK_CREATE',
      entityType: 'task',
      entityId: created.id,
      metadata: {
        title: created.title,
        assigneeUserId: created.assigneeUserId,
        assigneeRole: created.assigneeRole,
        assigneeDepartment: created.assigneeDepartment,
        linkedEntityType: created.entityType,
        linkedEntityId: created.entityId,
      },
      ...reqMeta,
    });

    return apiSuccess(created, 201);
  } catch (error) {
    console.error('Error creating task:', error);
    return apiError('Failed to create task', 500);
  }
}

