import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { batchAdjustments, warehouseBatches } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-batch-adjustment')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;
  const body = await parseJsonBody<{
    type: string;
    qtyDelta: string | number;
    unit?: string | null;
    reason?: string | null;
    metadata?: Record<string, any> | null;
  }>(request);
  if (!body) return apiError('Invalid request body', 400);

  if (!body.type || body.qtyDelta === null || body.qtyDelta === undefined || String(body.qtyDelta).trim() === '') {
    return apiError('Missing required fields: type, qtyDelta', 400);
  }

  try {
    const [batch] = await db.select().from(warehouseBatches).where(eq(warehouseBatches.id, id)).limit(1);
    if (!batch) return apiError('Batch not found', 404);

    const [created] = await db
      .insert(batchAdjustments)
      .values({
        batchId: id,
        type: body.type as any,
        qtyDelta: String(body.qtyDelta),
        unit: (body.unit || batch.unit || 'kg').toString(),
        reason: body.reason ?? undefined,
        createdBy: context.userId,
        metadata: body.metadata ?? undefined,
      })
      .returning();

    await db.update(warehouseBatches).set({ updatedAt: new Date() }).where(eq(warehouseBatches.id, id));

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'BATCH_ADJUSTMENT_CREATE',
      entityType: 'warehouse-batch',
      entityId: id,
      metadata: {
        batchNumber: batch.batchNumber,
        type: created.type,
        qtyDelta: created.qtyDelta,
        unit: created.unit,
      },
      ...meta,
    });

    return apiSuccess(created, 201);
  } catch (error) {
    console.error('Error creating batch adjustment:', error);
    return apiError('Failed to create batch adjustment', 500);
  }
}

