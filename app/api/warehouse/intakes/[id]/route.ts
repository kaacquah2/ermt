import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { warehouseIntakes, weighbridgeRecords, warehouseBatches, batchAdjustments, shipmentBatches } from '@/lib/db/schema';
import { and, desc, eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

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
    const [intake] = await db.select().from(warehouseIntakes).where(eq(warehouseIntakes.id, id)).limit(1);
    if (!intake) return apiError('Warehouse intake not found', 404);

    const weighbridge = await db
      .select()
      .from(weighbridgeRecords)
      .where(eq(weighbridgeRecords.intakeId, id))
      .orderBy(desc(weighbridgeRecords.weighedAt));

    const batches = await db
      .select()
      .from(warehouseBatches)
      .where(eq(warehouseBatches.intakeId, id))
      .orderBy(desc(warehouseBatches.createdAt));

    return apiSuccess({ intake, weighbridge, batches });
  } catch (error) {
    console.error('Error fetching intake:', error);
    return apiError('Failed to fetch intake', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-warehouse-intake')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;
  const body = await parseJsonBody<Partial<typeof warehouseIntakes.$inferInsert>>(request);
  if (!body) return apiError('Invalid request body', 400);

  try {
    const [existing] = await db.select().from(warehouseIntakes).where(eq(warehouseIntakes.id, id)).limit(1);
    if (!existing) return apiError('Warehouse intake not found', 404);

    const [updated] = await db
      .update(warehouseIntakes)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(warehouseIntakes.id, id))
      .returning();

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'warehouse-intake',
      entityId: id,
      changes: trackChanges(existing, body),
      ...meta,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating intake:', error);
    return apiError('Failed to update intake', 500);
  }
}

