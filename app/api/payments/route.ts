import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { payments, invoices } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import type { NewPayment } from '@/lib/db/schema';
import { createId } from '@paralleldrive/cuid2';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const invoiceId = searchParams.get('invoiceId');
    const status = searchParams.get('status');

    let conditions = [];
    if (invoiceId) {
      conditions.push(eq(payments.invoiceId, invoiceId));
    }
    if (status) {
      conditions.push(eq(payments.status, status as any));
    }

    const allPayments = conditions.length > 0
      ? await db.select().from(payments).where(and(...conditions))
      : await db.select().from(payments);

    return apiSuccess(allPayments);
  } catch (error) {
    console.error('Error fetching payments:', error);
    return apiError('Failed to fetch payments', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<Omit<NewPayment, 'paymentNumber'>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  // Validate required fields
  if (!body.invoiceId || !body.amount || !body.paymentMethod) {
    return apiError('Missing required fields: invoiceId, amount, paymentMethod', 400);
  }

  // Verify invoice exists
  const [invoice] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, body.invoiceId))
    .limit(1);

  if (!invoice) {
    return apiError('Invoice not found', 404);
  }

  try {
    // Generate payment number
    const paymentNumber = `PAY-${new Date().getFullYear()}-${createId().slice(0, 6).toUpperCase()}`;

    const [newPayment] = await db
      .insert(payments)
      .values({
        ...body,
        paymentNumber,
        processedBy: context.userId,
      })
      .returning();

    // Update invoice paid amount
    const currentPaidAmount = Number(invoice.paidAmount || 0);
    const paymentAmount = Number(body.amount);
    const newPaidAmount = currentPaidAmount + paymentAmount;
    const totalAmount = Number(invoice.amount);

    let invoiceStatus = invoice.status;
    if (newPaidAmount >= totalAmount) {
      invoiceStatus = 'paid';
    } else if (newPaidAmount > 0) {
      invoiceStatus = 'partially-paid';
    }

    await db
      .update(invoices)
      .set({
        paidAmount: newPaidAmount.toString(),
        status: invoiceStatus,
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, body.invoiceId));

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'payment',
      entityId: newPayment.id,
      ...metadata,
    });

    return apiSuccess(newPayment, 201);
  } catch (error) {
    console.error('Error creating payment:', error);
    return apiError('Failed to create payment', 500);
  }
}
