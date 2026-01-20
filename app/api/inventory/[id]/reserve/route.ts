import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { producerInventory, contracts } from '@/lib/db/schema';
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

  if (!hasPermission(context.userRole, 'create-contract')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<{ contractId: string }>(request);
  if (!body || !body.contractId) {
    return apiError('Missing contractId', 400);
  }

  try {
    // Verify contract exists
    const [contract] = await db
      .select()
      .from(contracts)
      .where(eq(contracts.id, body.contractId))
      .limit(1);

    if (!contract) {
      return apiError('Contract not found', 404);
    }

    // Get inventory item
    const [inventory] = await db
      .select()
      .from(producerInventory)
      .where(eq(producerInventory.id, id))
      .limit(1);

    if (!inventory) {
      return apiError('Inventory item not found', 404);
    }

    if (inventory.status !== 'available') {
      return apiError('Inventory item is not available for reservation', 400);
    }

    // Reserve inventory
    const [updated] = await db
      .update(producerInventory)
      .set({
        reservedForContractId: body.contractId,
        status: 'reserved',
        updatedAt: new Date(),
      })
      .where(eq(producerInventory.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'reserve',
      entityType: 'inventory',
      entityId: id,
      metadata: {
        ...metadata,
        contractId: body.contractId,
      },
    });

    return apiSuccess({ ...updated, message: 'Inventory reserved successfully' });
  } catch (error) {
    console.error('Error reserving inventory:', error);
    return apiError('Failed to reserve inventory', 500);
  }
}
