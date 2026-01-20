import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { warehouseBatches, warehouseIntakes, batchAdjustments, shipmentBatches } from '@/lib/db/schema';
import { and, desc, eq, sql } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

function toNum(v: any): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-warehouse-intakes')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [batch] = await db.select().from(warehouseBatches).where(eq(warehouseBatches.id, id)).limit(1);
    if (!batch) return apiError('Batch not found', 404);

    const [intake] = await db
      .select()
      .from(warehouseIntakes)
      .where(eq(warehouseIntakes.id, batch.intakeId))
      .limit(1);

    const adjustments = await db
      .select()
      .from(batchAdjustments)
      .where(eq(batchAdjustments.batchId, id))
      .orderBy(desc(batchAdjustments.createdAt));

    const allocations = await db
      .select()
      .from(shipmentBatches)
      .where(eq(shipmentBatches.batchId, id))
      .orderBy(desc(shipmentBatches.allocatedAt));

    const adjustmentsSum = adjustments.reduce((s, a) => s + toNum(a.qtyDelta), 0);
    const allocatedSum = allocations.reduce((s, a) => s + toNum(a.allocatedQty), 0);
    const baseNet = toNum(batch.netWeight);
    const effectiveNet = baseNet + adjustmentsSum;
    const available = effectiveNet - allocatedSum;

    return apiSuccess({
      batch,
      intake,
      adjustments,
      allocations,
      computed: {
        baseNet,
        adjustmentsSum,
        effectiveNet,
        allocatedSum,
        available,
        unit: batch.unit,
      },
    });
  } catch (error) {
    console.error('Error fetching batch:', error);
    return apiError('Failed to fetch batch', 500);
  }
}

