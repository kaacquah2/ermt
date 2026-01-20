import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { payments } from '@/lib/db/schema';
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

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.id, id))
      .limit(1);

    if (!payment) {
      return apiError('Payment not found', 404);
    }

    return apiSuccess(payment);
  } catch (error) {
    console.error('Error fetching payment:', error);
    return apiError('Failed to fetch payment', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<Partial<typeof payments.$inferInsert>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Get existing payment for audit log
    const [existing] = await db
      .select()
      .from(payments)
      .where(eq(payments.id, id))
      .limit(1);

    if (!existing) {
      return apiError('Payment not found', 404);
    }

    const [updated] = await db
      .update(payments)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'payment',
      entityId: id,
      changes: trackChanges(existing, body),
      ...metadata,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating payment:', error);
    return apiError('Failed to update payment', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [deleted] = await db
      .delete(payments)
      .where(eq(payments.id, id))
      .returning();

    if (!deleted) {
      return apiError('Payment not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'payment',
      entityId: id,
      ...metadata,
    });

    return apiSuccess({ message: 'Payment deleted successfully' });
  } catch (error) {
    console.error('Error deleting payment:', error);
    return apiError('Failed to delete payment', 500);
  }
}
