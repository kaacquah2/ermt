import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { shipments, contracts, users, buyers, producers } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import { notifyShipmentStatusChange } from '@/lib/notifications';
import { sendShipmentUpdateEmail } from '@/lib/email';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-shipments')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [shipment] = await db
      .select()
      .from(shipments)
      .where(eq(shipments.id, id))
      .limit(1);

    if (!shipment) {
      return apiError('Shipment not found', 404);
    }

    // External portals must only access their own shipments (via contract ownership)
    if (context.userRole === 'Producer (Local Supplier)') {
      const [producer] = await db
        .select({ id: producers.id })
        .from(producers)
        .where(eq(producers.userId, context.userId))
        .limit(1);
      if (!producer) return apiError('Shipment not found', 404);

      const producerContracts = await db
        .select({ id: contracts.id })
        .from(contracts)
        .where(eq(contracts.producerId, producer.id));
      const contractIds = producerContracts.map((c) => c.id);
      if (contractIds.length === 0) return apiError('Shipment not found', 404);
      if (!contractIds.includes(shipment.contractId)) return apiError('Shipment not found', 404);
    }

    if (context.userRole === 'Foreign Buyer') {
      const [buyer] = await db
        .select({ id: buyers.id })
        .from(buyers)
        .where(eq(buyers.userId, context.userId))
        .limit(1);
      if (!buyer) return apiError('Shipment not found', 404);

      const buyerContracts = await db
        .select({ id: contracts.id })
        .from(contracts)
        .where(eq(contracts.buyerId, buyer.id));
      const contractIds = buyerContracts.map((c) => c.id);
      if (contractIds.length === 0) return apiError('Shipment not found', 404);
      if (!contractIds.includes(shipment.contractId)) return apiError('Shipment not found', 404);
    }

    return apiSuccess(shipment);
  } catch (error) {
    console.error('Error fetching shipment:', error);
    return apiError('Failed to fetch shipment', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-shipment')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<Partial<typeof shipments.$inferInsert>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Get existing shipment for audit log
    const [existing] = await db
      .select()
      .from(shipments)
      .where(eq(shipments.id, id))
      .limit(1);

    if (!existing) {
      return apiError('Shipment not found', 404);
    }

    const [updated] = await db
      .update(shipments)
      .set({
        ...body,
        updatedAt: new Date(),
        lastUpdate: new Date(),
      })
      .where(eq(shipments.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'shipment',
      entityId: id,
      changes: trackChanges(existing, body),
      ...metadata,
    });

    // Notify users if status changed
    if (body.status && body.status !== existing.status) {
      try {
        // Get contract to find related users
        const [contractData] = await db
          .select({
            contract: contracts,
            buyer: buyers,
          })
          .from(contracts)
          .leftJoin(buyers, eq(contracts.buyerId, buyers.id))
          .where(eq(contracts.id, existing.contractId))
          .limit(1);

        const contract = contractData?.contract;
        const buyer = contractData?.buyer;

        const userIdsToNotify = contract ? [contract.createdBy].filter(Boolean) : [];

        // Send in-app notification
        await notifyShipmentStatusChange(
          updated.id,
          updated.shipmentNumber,
          body.status,
          userIdsToNotify
        );

        // Send email notification to buyer if they have an email
        if (buyer?.userId) {
          const [buyerUser] = await db
            .select()
            .from(users)
            .where(eq(users.id, buyer.userId))
            .limit(1);

          if (buyerUser?.email) {
            await sendShipmentUpdateEmail(
              updated.shipmentNumber,
              buyerUser.email,
              body.status,
              updated.currentLocation || undefined
            );
          }
        }
      } catch (error) {
        // Don't fail the request if notification/email fails
        console.error('Error sending notification/email:', error);
      }
    }

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating shipment:', error);
    return apiError('Failed to update shipment', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'delete-contract')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [deleted] = await db
      .delete(shipments)
      .where(eq(shipments.id, id))
      .returning();

    if (!deleted) {
      return apiError('Shipment not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'shipment',
      entityId: id,
      ...metadata,
    });

    return apiSuccess({ message: 'Shipment deleted successfully' });
  } catch (error) {
    console.error('Error deleting shipment:', error);
    return apiError('Failed to delete shipment', 500);
  }
}
