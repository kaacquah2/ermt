import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { warehouseBatches, warehouseIntakes } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import { createId } from '@paralleldrive/cuid2';

type CreateBatchInput = {
  netWeight: string | number;
  unit?: string | null;
  notes?: string | null;
  metadata?: Record<string, any> | null;
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-warehouse-batch')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;
  const body = await parseJsonBody<{ batches: CreateBatchInput[] }>(request);
  if (!body || !Array.isArray(body.batches) || body.batches.length === 0) {
    return apiError('Missing required field: batches[]', 400);
  }

  try {
    const [intake] = await db.select().from(warehouseIntakes).where(eq(warehouseIntakes.id, id)).limit(1);
    if (!intake) return apiError('Warehouse intake not found', 404);

    const batchValues = body.batches.map((b) => {
      if (b.netWeight === null || b.netWeight === undefined || String(b.netWeight).trim() === '') {
        throw new Error('Each batch must include netWeight');
      }
      const batchNumber = `BATCH-${new Date().getFullYear()}-${createId().slice(0, 6).toUpperCase()}`;
      const qrPayload = `ERMT:BATCH:${batchNumber}:${createId().slice(0, 8).toUpperCase()}`;
      return {
        batchNumber,
        intakeId: id,
        warehouseId: intake.warehouseId,
        contractId: intake.contractId ?? undefined,
        commodity: intake.commodity,
        netWeight: String(b.netWeight),
        unit: (b.unit || 'kg').toString(),
        qrPayload,
        status: 'available' as any,
        notes: b.notes ?? undefined,
        metadata: b.metadata ?? undefined,
        updatedAt: new Date(),
      };
    });

    const created = await db.insert(warehouseBatches).values(batchValues).returning();

    // Move intake forward
    if (intake.status === 'pending' || intake.status === 'weighed') {
      await db
        .update(warehouseIntakes)
        .set({ status: 'batched' as any, updatedAt: new Date() })
        .where(eq(warehouseIntakes.id, id));
    }

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'WAREHOUSE_BATCH_CREATE',
      entityType: 'warehouse-intake',
      entityId: id,
      metadata: {
        intakeNumber: intake.intakeNumber,
        batchCount: created.length,
        totalNetWeight: created.reduce((s, b) => s + Number(b.netWeight || 0), 0),
      },
      ...meta,
    });

    return apiSuccess({ batches: created }, 201);
  } catch (error: any) {
    console.error('Error creating batches:', error);
    if (error?.message?.includes('Each batch must include netWeight')) {
      return apiError(error.message, 400);
    }
    return apiError('Failed to create batches', 500);
  }
}

