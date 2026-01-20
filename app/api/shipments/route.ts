import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { shipments, contracts, producers, buyers } from '@/lib/db/schema';
import { eq, and, inArray } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import type { NewShipment } from '@/lib/db/schema';
import { createId } from '@paralleldrive/cuid2';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-shipments')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const contractId = searchParams.get('contractId');
    const status = searchParams.get('status');

    let conditions = [];

    // External portals must be strictly scoped to their own records
    if (context.userRole === 'Producer (Local Supplier)') {
      const [producer] = await db
        .select({ id: producers.id })
        .from(producers)
        .where(eq(producers.userId, context.userId))
        .limit(1);

      if (!producer) return apiSuccess([]);

      const producerContracts = await db
        .select({ id: contracts.id })
        .from(contracts)
        .where(eq(contracts.producerId, producer.id));

      const contractIds = producerContracts.map((c) => c.id);
      if (contractIds.length === 0) return apiSuccess([]);

      conditions.push(inArray(shipments.contractId, contractIds));
    }

    if (context.userRole === 'Foreign Buyer') {
      const [buyer] = await db
        .select({ id: buyers.id })
        .from(buyers)
        .where(eq(buyers.userId, context.userId))
        .limit(1);

      if (!buyer) return apiSuccess([]);

      const buyerContracts = await db
        .select({ id: contracts.id })
        .from(contracts)
        .where(eq(contracts.buyerId, buyer.id));

      const contractIds = buyerContracts.map((c) => c.id);
      if (contractIds.length === 0) return apiSuccess([]);

      conditions.push(inArray(shipments.contractId, contractIds));
    }

    if (contractId) {
      // If scoped, only allow querying within the caller's scope.
      // (If not in scope, return empty list to avoid enumeration.)
      if (conditions.length > 0) {
        // conditions[0] is our scope filter; we still apply contractId for narrowing.
        // If contractId is outside scope, the intersection will be empty.
      }
      conditions.push(eq(shipments.contractId, contractId));
    }
    if (status) {
      conditions.push(eq(shipments.status, status as any));
    }

    const allShipments = conditions.length > 0
      ? await db.select().from(shipments).where(and(...conditions))
      : await db.select().from(shipments);

    return apiSuccess(allShipments);
  } catch (error) {
    console.error('Error fetching shipments:', error);
    return apiError('Failed to fetch shipments', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-shipment')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<Omit<NewShipment, 'shipmentNumber'>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  // Validate required fields
  if (!body.contractId || !body.quantity || !body.commodity || !body.origin || !body.destination) {
    return apiError('Missing required fields: contractId, quantity, commodity, origin, destination', 400);
  }

  // Verify contract exists
  const [contract] = await db
    .select()
    .from(contracts)
    .where(eq(contracts.id, body.contractId))
    .limit(1);

  if (!contract) {
    return apiError('Contract not found', 404);
  }

  try {
    // Generate shipment number
    const shipmentNumber = `SHIP-${new Date().getFullYear()}-${createId().slice(0, 6).toUpperCase()}`;

    const [newShipment] = await db
      .insert(shipments)
      .values({
        ...body,
        shipmentNumber,
      })
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'shipment',
      entityId: newShipment.id,
      ...metadata,
    });

    return apiSuccess(newShipment, 201);
  } catch (error) {
    console.error('Error creating shipment:', error);
    return apiError('Failed to create shipment', 500);
  }
}
