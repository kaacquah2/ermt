import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { buyers } from '@/lib/db/schema';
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

  if (!hasPermission(context.userRole, 'view-contracts')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [buyer] = await db
      .select()
      .from(buyers)
      .where(eq(buyers.id, id))
      .limit(1);

    if (!buyer) {
      return apiError('Buyer not found', 404);
    }

    return apiSuccess(buyer);
  } catch (error) {
    console.error('Error fetching buyer:', error);
    return apiError('Failed to fetch buyer', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-contract')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<Partial<typeof buyers.$inferInsert>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Get existing buyer for audit log
    const [existing] = await db
      .select()
      .from(buyers)
      .where(eq(buyers.id, id))
      .limit(1);

    if (!existing) {
      return apiError('Buyer not found', 404);
    }

    const [updated] = await db
      .update(buyers)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(buyers.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'buyer',
      entityId: id,
      changes: trackChanges(existing, body),
      ...metadata,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating buyer:', error);
    return apiError('Failed to update buyer', 500);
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
      .delete(buyers)
      .where(eq(buyers.id, id))
      .returning();

    if (!deleted) {
      return apiError('Buyer not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'buyer',
      entityId: id,
      ...metadata,
    });

    return apiSuccess({ message: 'Buyer deleted successfully' });
  } catch (error) {
    console.error('Error deleting buyer:', error);
    return apiError('Failed to delete buyer', 500);
  }
}
