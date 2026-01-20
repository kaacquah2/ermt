import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { batchAdjustments, shipmentBatches, warehouseBatches, warehouses } from '@/lib/db/schema';
import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

function toNum(v: any): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-warehouse-reports')) {
    return apiError('Forbidden', 403);
  }

  try {
    const url = new URL(request.url);
    const warehouseId = url.searchParams.get('warehouseId');
    const from = url.searchParams.get('from'); // ISO date
    const to = url.searchParams.get('to'); // ISO date

    const conditions: any[] = [];
    if (warehouseId) conditions.push(eq(warehouseBatches.warehouseId, warehouseId));
    if (from) conditions.push(gte(warehouseBatches.createdAt, new Date(from)));
    if (to) conditions.push(lte(warehouseBatches.createdAt, new Date(to)));

    const batches =
      conditions.length > 0
        ? await db.select().from(warehouseBatches).where(and(...conditions))
        : await db.select().from(warehouseBatches);

    if (batches.length === 0) {
      return apiSuccess({
        warehouseId,
        range: { from, to },
        totals: { received: 0, adjustments: 0, allocated: 0, shrinkage: 0 },
        byCommodity: [],
      });
    }

    const batchIds = batches.map((b) => b.id);
    const adjustments = await db.select().from(batchAdjustments).where(inArray(batchAdjustments.batchId, batchIds as any));
    const allocations = await db.select().from(shipmentBatches).where(inArray(shipmentBatches.batchId, batchIds as any));

    const adjustmentsByBatch = new Map<string, number>();
    for (const a of adjustments) {
      adjustmentsByBatch.set(a.batchId, (adjustmentsByBatch.get(a.batchId) || 0) + toNum(a.qtyDelta));
    }
    const allocatedByBatch = new Map<string, number>();
    for (const a of allocations) {
      allocatedByBatch.set(a.batchId, (allocatedByBatch.get(a.batchId) || 0) + toNum(a.allocatedQty));
    }

    const commodityAgg = new Map<
      string,
      { commodity: string; received: number; adjustments: number; allocated: number; shrinkage: number }
    >();

    let totalReceived = 0;
    let totalAdjustments = 0;
    let totalAllocated = 0;

    for (const b of batches) {
      const received = toNum(b.netWeight);
      const adj = adjustmentsByBatch.get(b.id) || 0;
      const allocated = allocatedByBatch.get(b.id) || 0;
      const shrinkage = received + adj - allocated;

      totalReceived += received;
      totalAdjustments += adj;
      totalAllocated += allocated;

      const key = b.commodity || 'Unknown';
      const current =
        commodityAgg.get(key) || { commodity: key, received: 0, adjustments: 0, allocated: 0, shrinkage: 0 };
      current.received += received;
      current.adjustments += adj;
      current.allocated += allocated;
      current.shrinkage += shrinkage;
      commodityAgg.set(key, current);
    }

    const byCommodity = Array.from(commodityAgg.values()).sort((a, b) => a.commodity.localeCompare(b.commodity));
    const totals = {
      received: totalReceived,
      adjustments: totalAdjustments,
      allocated: totalAllocated,
      shrinkage: totalReceived + totalAdjustments - totalAllocated,
    };

    return apiSuccess({
      warehouseId,
      range: { from, to },
      totals,
      byCommodity,
    });
  } catch (error) {
    console.error('Error generating shrinkage report:', error);
    return apiError('Failed to generate shrinkage report', 500);
  }
}

