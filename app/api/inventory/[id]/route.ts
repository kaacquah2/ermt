import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { producerInventory } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-producers')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [inventory] = await db
      .select()
      .from(producerInventory)
      .where(eq(producerInventory.id, id))
      .limit(1);

    if (!inventory) {
      return apiError('Inventory item not found', 404);
    }

    return apiSuccess(inventory);
  } catch (error) {
    console.error('Error fetching inventory:', error);
    return apiError('Failed to fetch inventory', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-producer')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<Partial<typeof producerInventory.$inferInsert>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Get existing inventory for audit log
    const [existing] = await db
      .select()
      .from(producerInventory)
      .where(eq(producerInventory.id, id))
      .limit(1);

    if (!existing) {
      return apiError('Inventory item not found', 404);
    }

    const [updated] = await db
      .update(producerInventory)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(producerInventory.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'inventory',
      entityId: id,
      changes: trackChanges(existing, body),
      ...metadata,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating inventory:', error);
    return apiError('Failed to update inventory', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-producer')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [deleted] = await db
      .delete(producerInventory)
      .where(eq(producerInventory.id, id))
      .returning();

    if (!deleted) {
      return apiError('Inventory item not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'inventory',
      entityId: id,
      ...metadata,
    });

    return apiSuccess({ message: 'Inventory item deleted successfully' });
  } catch (error) {
    console.error('Error deleting inventory:', error);
    return apiError('Failed to delete inventory', 500);
  }
}
