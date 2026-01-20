import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { invoices, buyers } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import { sendInvoiceEmail } from '@/lib/email';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-invoice')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    // Get invoice with buyer information
    const [invoiceData] = await db
      .select({
        invoice: invoices,
        buyer: buyers,
      })
      .from(invoices)
      .leftJoin(buyers, eq(invoices.buyerId, buyers.id))
      .where(eq(invoices.id, id))
      .limit(1);

    if (!invoiceData || !invoiceData.invoice) {
      return apiError('Invoice not found', 404);
    }

    const invoice = invoiceData.invoice;
    const buyer = invoiceData.buyer;

    // Update invoice status to 'sent'
    const [updated] = await db
      .update(invoices)
      .set({
        status: 'sent',
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'send',
      entityType: 'invoice',
      entityId: id,
      metadata: { ...metadata, previousStatus: invoice.status },
    });

    // Send email notification to buyer
    if (buyer?.email) {
      try {
        await sendInvoiceEmail(
          invoice.invoiceNumber,
          buyer.email,
          invoice.amount,
          invoice.currency || 'USD',
          invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : 'N/A'
        );
      } catch (emailError) {
        console.error('Error sending invoice email:', emailError);
        // Don't fail the request if email fails, just log it
      }
    }

    return apiSuccess({ ...updated, message: 'Invoice sent successfully' });
  } catch (error) {
    console.error('Error sending invoice:', error);
    return apiError('Failed to send invoice', 500);
  }
}
