import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { shipments, shipmentBatches, warehouseBatches, batchAdjustments } from '@/lib/db/schema';
import { and, eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

function toNum(v: any): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

async function getBatchAvailable(batchId: string): Promise<{ available: number; unit: string; baseNet: number }> {
  const [batch] = await db.select().from(warehouseBatches).where(eq(warehouseBatches.id, batchId)).limit(1);
  if (!batch) throw new Error('BATCH_NOT_FOUND');

  const adjustments = await db.select().from(batchAdjustments).where(eq(batchAdjustments.batchId, batchId));
  const allocations = await db.select().from(shipmentBatches).where(eq(shipmentBatches.batchId, batchId));

  const baseNet = toNum(batch.netWeight);
  const adjSum = adjustments.reduce((s, a) => s + toNum(a.qtyDelta), 0);
  const allocatedSum = allocations.reduce((s, a) => s + toNum(a.allocatedQty), 0);
  return { available: baseNet + adjSum - allocatedSum, unit: batch.unit, baseNet };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'link-batch-shipment')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params; // shipmentId
  const body = await parseJsonBody<{ batchId: string; allocatedQty: string | number; unit?: string | null }>(request);
  if (!body) return apiError('Invalid request body', 400);

  if (!body.batchId || body.allocatedQty === null || body.allocatedQty === undefined || String(body.allocatedQty).trim() === '') {
    return apiError('Missing required fields: batchId, allocatedQty', 400);
  }

  try {
    const [shipment] = await db.select().from(shipments).where(eq(shipments.id, id)).limit(1);
    if (!shipment) return apiError('Shipment not found', 404);

    const [batch] = await db.select().from(warehouseBatches).where(eq(warehouseBatches.id, body.batchId)).limit(1);
    if (!batch) return apiError('Batch not found', 404);

    // Basic guard: commodity should match
    if (shipment.commodity && batch.commodity && shipment.commodity !== batch.commodity) {
      return apiError('Batch commodity does not match shipment commodity', 400);
    }

    const { available, unit: batchUnit } = await getBatchAvailable(body.batchId);
    const qty = toNum(body.allocatedQty);
    if (qty <= 0) return apiError('allocatedQty must be > 0', 400);

    const unit = (body.unit || batchUnit || 'kg').toString();
    if (batchUnit && unit !== batchUnit) {
      return apiError(`Unit mismatch. Batch unit is ${batchUnit}`, 400);
    }

    if (qty > available + 1e-9) {
      return apiError(`Insufficient batch availability. Available: ${available.toFixed(2)} ${unit}`, 400);
    }

    const [created] = await db
      .insert(shipmentBatches)
      .values({
        shipmentId: id,
        batchId: body.batchId,
        allocatedQty: String(body.allocatedQty),
        unit,
        allocatedBy: context.userId,
        allocatedAt: new Date(),
      })
      .returning();

    // Mark batch allocated (simple status transition)
    if (batch.status === 'available') {
      await db
        .update(warehouseBatches)
        .set({ status: 'allocated' as any, updatedAt: new Date() })
        .where(eq(warehouseBatches.id, body.batchId));
    } else {
      await db.update(warehouseBatches).set({ updatedAt: new Date() }).where(eq(warehouseBatches.id, body.batchId));
    }

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'SHIPMENT_BATCH_LINK',
      entityType: 'shipment',
      entityId: id,
      metadata: {
        shipmentNumber: shipment.shipmentNumber,
        batchId: body.batchId,
        batchNumber: batch.batchNumber,
        allocatedQty: created.allocatedQty,
        unit,
      },
      ...meta,
    });

    return apiSuccess(created, 201);
  } catch (error: any) {
    console.error('Error linking batch to shipment:', error);
    if (error?.message === 'BATCH_NOT_FOUND') return apiError('Batch not found', 404);
    return apiError('Failed to link batch to shipment', 500);
  }
}

