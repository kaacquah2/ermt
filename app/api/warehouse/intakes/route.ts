import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { warehouseIntakes, warehouses, producers } from '@/lib/db/schema';
import { and, asc, desc, eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import type { NewWarehouseIntake } from '@/lib/db/schema';
import { createId } from '@paralleldrive/cuid2';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-warehouse-intakes')) {
    return apiError('Forbidden', 403);
  }

  try {
    const url = new URL(request.url);
    const warehouseId = url.searchParams.get('warehouseId');
    const producerId = url.searchParams.get('producerId');
    const contractId = url.searchParams.get('contractId');
    const status = url.searchParams.get('status');

    const conditions: any[] = [];
    if (warehouseId) conditions.push(eq(warehouseIntakes.warehouseId, warehouseId));
    if (producerId) conditions.push(eq(warehouseIntakes.producerId, producerId));
    if (contractId) conditions.push(eq(warehouseIntakes.contractId, contractId));
    if (status) conditions.push(eq(warehouseIntakes.status, status as any));

    const data =
      conditions.length > 0
        ? await db.select().from(warehouseIntakes).where(and(...conditions)).orderBy(desc(warehouseIntakes.receivedAt))
        : await db.select().from(warehouseIntakes).orderBy(desc(warehouseIntakes.receivedAt));

    return apiSuccess(data);
  } catch (error) {
    console.error('Error fetching warehouse intakes:', error);
    return apiError('Failed to fetch warehouse intakes', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-warehouse-intake')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<
    Omit<NewWarehouseIntake, 'intakeNumber' | 'receivedBy' | 'receivedAt' | 'status'> & {
      receivedAt?: string | null;
      status?: string | null;
    }
  >(request);
  if (!body) return apiError('Invalid request body', 400);

  if (!body.warehouseId || !body.producerId || !body.commodity) {
    return apiError('Missing required fields: warehouseId, producerId, commodity', 400);
  }

  // Validate warehouse and producer exist (basic guardrails)
  const [warehouse] = await db
    .select({ id: warehouses.id })
    .from(warehouses)
    .where(eq(warehouses.id, body.warehouseId))
    .limit(1);
  if (!warehouse) return apiError('Warehouse not found', 404);

  const [producer] = await db
    .select({ id: producers.id })
    .from(producers)
    .where(eq(producers.id, body.producerId))
    .limit(1);
  if (!producer) return apiError('Producer not found', 404);

  try {
    const intakeNumber = `INTAKE-${new Date().getFullYear()}-${createId().slice(0, 6).toUpperCase()}`;

    const [created] = await db
      .insert(warehouseIntakes)
      .values({
        intakeNumber,
        warehouseId: body.warehouseId,
        producerId: body.producerId,
        contractId: body.contractId ?? undefined,
        commodity: body.commodity,
        receivedAt: body.receivedAt ? new Date(body.receivedAt) : new Date(),
        receivedBy: context.userId,
        status: (body.status as any) ?? 'pending',
        notes: body.notes ?? undefined,
        metadata: (body as any).metadata ?? undefined,
        updatedAt: new Date(),
      })
      .returning();

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'warehouse-intake',
      entityId: created.id,
      metadata: {
        intakeNumber,
        warehouseId: created.warehouseId,
        producerId: created.producerId,
        contractId: created.contractId,
      },
      ...meta,
    });

    return apiSuccess(created, 201);
  } catch (error) {
    console.error('Error creating warehouse intake:', error);
    return apiError('Failed to create warehouse intake', 500);
  }
}

