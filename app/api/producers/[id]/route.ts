import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { producers } from '@/lib/db/schema';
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
    const [producer] = await db
      .select()
      .from(producers)
      .where(eq(producers.id, id))
      .limit(1);

    if (!producer) {
      return apiError('Producer not found', 404);
    }

    return apiSuccess(producer);
  } catch (error) {
    console.error('Error fetching producer:', error);
    return apiError('Failed to fetch producer', 500);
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

  const body = await parseJsonBody<Partial<typeof producers.$inferInsert>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Get existing producer for audit log
    const [existing] = await db
      .select()
      .from(producers)
      .where(eq(producers.id, id))
      .limit(1);

    if (!existing) {
      return apiError('Producer not found', 404);
    }

    const [updated] = await db
      .update(producers)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(producers.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'producer',
      entityId: id,
      changes: trackChanges(existing, body),
      ...metadata,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating producer:', error);
    return apiError('Failed to update producer', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'delete-producer')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [deleted] = await db
      .delete(producers)
      .where(eq(producers.id, id))
      .returning();

    if (!deleted) {
      return apiError('Producer not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'producer',
      entityId: id,
      ...metadata,
    });

    return apiSuccess({ message: 'Producer deleted successfully' });
  } catch (error) {
    console.error('Error deleting producer:', error);
    return apiError('Failed to delete producer', 500);
  }
}
