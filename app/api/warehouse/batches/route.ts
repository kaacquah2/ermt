import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { warehouseBatches } from '@/lib/db/schema';
import { and, desc, eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-warehouse-intakes')) {
    return apiError('Forbidden', 403);
  }

  try {
    const url = new URL(request.url);
    const warehouseId = url.searchParams.get('warehouseId');
    const status = url.searchParams.get('status');
    const contractId = url.searchParams.get('contractId');
    const commodity = url.searchParams.get('commodity');
    const qr = url.searchParams.get('qr');

    const conditions: any[] = [];
    if (warehouseId) conditions.push(eq(warehouseBatches.warehouseId, warehouseId));
    if (status) conditions.push(eq(warehouseBatches.status, status as any));
    if (contractId) conditions.push(eq(warehouseBatches.contractId, contractId));
    if (commodity) conditions.push(eq(warehouseBatches.commodity, commodity));
    if (qr) conditions.push(eq(warehouseBatches.qrPayload, qr));

    const data =
      conditions.length > 0
        ? await db.select().from(warehouseBatches).where(and(...conditions)).orderBy(desc(warehouseBatches.createdAt))
        : await db.select().from(warehouseBatches).orderBy(desc(warehouseBatches.createdAt));

    return apiSuccess(data);
  } catch (error) {
    console.error('Error fetching batches:', error);
    return apiError('Failed to fetch batches', 500);
  }
}

