import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { invoices } from '@/lib/db/schema';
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

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<{ paidAmount?: number; paymentMethod?: string; paymentDate?: string }>(request);

  try {
    const { id } = await params;

    const [invoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, id))
      .limit(1);

    if (!invoice) {
      return apiError('Invoice not found', 404);
    }

    const paidAmount = body?.paidAmount ? Number(body.paidAmount) : Number(invoice.amount);
    const totalAmount = Number(invoice.amount);
    const currentPaidAmount = Number(invoice.paidAmount || 0);
    const newPaidAmount = currentPaidAmount + paidAmount;

    // Determine status based on payment
    let status: 'partially-paid' | 'paid' = 'partially-paid';
    if (newPaidAmount >= totalAmount) {
      status = 'paid';
    }

    const [updated] = await db
      .update(invoices)
      .set({
        status,
        paidAmount: newPaidAmount.toString(),
        paymentDate: body?.paymentDate ? new Date(body.paymentDate) : new Date(),
        paymentMethod: body?.paymentMethod || invoice.paymentMethod,
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'mark-paid',
      entityType: 'invoice',
      entityId: id,
      metadata: {
        ...metadata,
        paidAmount: paidAmount.toString(),
        previousPaidAmount: invoice.paidAmount?.toString() || '0',
        newStatus: status,
      },
    });

    return apiSuccess({ ...updated, message: 'Invoice payment recorded successfully' });
  } catch (error) {
    console.error('Error marking invoice as paid:', error);
    return apiError('Failed to mark invoice as paid', 500);
  }
}
