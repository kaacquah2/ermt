import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents, producers, producerProductionLogs } from '@/lib/db/schema';
import { and, desc, eq, sql } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

async function getProducerIdForUser(userId: string): Promise<string | null> {
  const [producer] = await db
    .select({ id: producers.id })
    .from(producers)
    .where(eq(producers.userId, userId))
    .limit(1);
  return producer?.id ?? null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-production-logs')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [log] = await db
      .select()
      .from(producerProductionLogs)
      .where(eq(producerProductionLogs.id, id))
      .limit(1);

    if (!log) return apiError('Production log not found', 404);

    // Producers can only view their own logs
    if (context.userRole === 'Producer (Local Supplier)') {
      const producerId = await getProducerIdForUser(context.userId);
      if (!producerId || log.producerId !== producerId) {
        return apiError('Forbidden', 403);
      }
    }

    const evidenceDocs = await db
      .select({
        id: documents.id,
        title: documents.title,
        fileName: documents.fileName,
        fileSize: documents.fileSize,
        mimeType: documents.mimeType,
        createdAt: documents.createdAt,
        metadata: documents.metadata,
      })
      .from(documents)
      .where(
        and(
          eq(documents.type, 'production-evidence' as any),
          sql`${documents.metadata} ->> 'productionLogId' = ${id}`
        )
      )
      .orderBy(desc(documents.createdAt));

    return apiSuccess({ log, evidence: evidenceDocs });
  } catch (error) {
    console.error('Error fetching production log:', error);
    return apiError('Failed to fetch production log', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-production-log')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;
  const body = await parseJsonBody<Partial<typeof producerProductionLogs.$inferInsert>>(request);
  if (!body) return apiError('Invalid request body', 400);

  try {
    const [existing] = await db
      .select()
      .from(producerProductionLogs)
      .where(eq(producerProductionLogs.id, id))
      .limit(1);

    if (!existing) return apiError('Production log not found', 404);

    if (context.userRole === 'Producer (Local Supplier)') {
      const producerId = await getProducerIdForUser(context.userId);
      if (!producerId || existing.producerId !== producerId) {
        return apiError('Forbidden', 403);
      }
    }

    const [updated] = await db
      .update(producerProductionLogs)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(producerProductionLogs.id, id))
      .returning();

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'producer-production-log',
      entityId: id,
      changes: trackChanges(existing, body),
      ...meta,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating production log:', error);
    return apiError('Failed to update production log', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'delete-production-log')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [existing] = await db
      .select()
      .from(producerProductionLogs)
      .where(eq(producerProductionLogs.id, id))
      .limit(1);

    if (!existing) return apiError('Production log not found', 404);

    if (context.userRole === 'Producer (Local Supplier)') {
      const producerId = await getProducerIdForUser(context.userId);
      if (!producerId || existing.producerId !== producerId) {
        return apiError('Forbidden', 403);
      }
    }

    const [deleted] = await db
      .delete(producerProductionLogs)
      .where(eq(producerProductionLogs.id, id))
      .returning();

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'producer-production-log',
      entityId: id,
      metadata: { producerId: existing.producerId },
      ...meta,
    });

    return apiSuccess({ message: 'Production log deleted successfully', deletedId: deleted?.id });
  } catch (error) {
    console.error('Error deleting production log:', error);
    return apiError('Failed to delete production log', 500);
  }
}

