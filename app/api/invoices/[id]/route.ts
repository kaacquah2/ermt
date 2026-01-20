import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { invoices } from '@/lib/db/schema';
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

  if (!hasPermission(context.userRole, 'view-invoices')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [invoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, id))
      .limit(1);

    if (!invoice) {
      return apiError('Invoice not found', 404);
    }

    return apiSuccess(invoice);
  } catch (error) {
    console.error('Error fetching invoice:', error);
    return apiError('Failed to fetch invoice', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-invoice')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<Partial<typeof invoices.$inferInsert>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Get existing invoice for audit log
    const [existing] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, id))
      .limit(1);

    if (!existing) {
      return apiError('Invoice not found', 404);
    }

    const [updated] = await db
      .update(invoices)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'invoice',
      entityId: id,
      changes: trackChanges(existing, body),
      ...metadata,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating invoice:', error);
    return apiError('Failed to update invoice', 500);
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
      .delete(invoices)
      .where(eq(invoices.id, id))
      .returning();

    if (!deleted) {
      return apiError('Invoice not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'invoice',
      entityId: id,
      ...metadata,
    });

    return apiSuccess({ message: 'Invoice deleted successfully' });
  } catch (error) {
    console.error('Error deleting invoice:', error);
    return apiError('Failed to delete invoice', 500);
  }
}
