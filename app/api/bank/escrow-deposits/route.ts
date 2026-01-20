import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { payments, invoices, contracts } from '@/lib/db/schema';
import { sql, eq, and, desc } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Bank operations require payment processing permission
  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    // Get escrow payments (payments with escrow method)
    let query = db
      .select({
        paymentId: payments.id,
        paymentNumber: payments.paymentNumber,
        invoiceId: payments.invoiceId,
        invoiceNumber: invoices.invoiceNumber,
        contractId: invoices.contractId,
        contractNumber: contracts.contractNumber,
        commodity: contracts.commodity,
        amount: payments.amount,
        currency: payments.currency,
        status: payments.status,
        paymentMethod: payments.paymentMethod,
        transactionId: payments.transactionId,
        bankReference: payments.bankReference,
        paymentDate: payments.paymentDate,
        notes: payments.notes,
        createdAt: payments.createdAt,
        metadata: sql<Record<string, any>>`COALESCE(${payments.metadata}, '{}'::jsonb)`,
      })
      .from(payments)
      .innerJoin(invoices, eq(payments.invoiceId, invoices.id))
      .innerJoin(contracts, eq(invoices.contractId, contracts.id))
      .where(
        and(
          sql`${payments.paymentMethod} ILIKE '%escrow%'`,
          ...(status ? [eq(payments.status, status as 'pending' | 'processing' | 'confirmed' | 'completed' | 'failed' | 'refunded')] : [])
        )
      )
      .orderBy(desc(payments.createdAt));

    const deposits = await query;

    // Calculate summary
    const summary = {
      total: deposits.length,
      pending: deposits.filter(d => d.status === 'pending').length,
      confirmed: deposits.filter(d => d.status === 'confirmed' || d.status === 'processing').length,
      released: deposits.filter(d => d.status === 'completed').length,
      totalAmount: deposits.reduce((sum, d) => sum + Number(d.amount || 0), 0),
      pendingAmount: deposits
        .filter(d => d.status === 'pending')
        .reduce((sum, d) => sum + Number(d.amount || 0), 0),
    };

    return apiSuccess({
      deposits,
      summary,
    });
  } catch (error) {
    console.error('Error fetching escrow deposits:', error);
    return apiError('Failed to fetch escrow deposits', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  try {
    const body = await parseJsonBody<{
      paymentId: string;
      transactionId: string;
      bankReference: string;
      confirmationDate?: string;
      notes?: string;
    }>(request);

    if (!body || !body.paymentId || !body.transactionId || !body.bankReference) {
      return apiError('Missing required fields: paymentId, transactionId, bankReference', 400);
    }

    // Update payment with confirmation
    const [updated] = await db
      .update(payments)
      .set({
        transactionId: body.transactionId,
        bankReference: body.bankReference,
        status: 'confirmed',
        paymentDate: body.confirmationDate ? new Date(body.confirmationDate) : new Date(),
        notes: body.notes || undefined,
        processedBy: context.userId,
        updatedAt: new Date(),
        metadata: sql`COALESCE(${payments.metadata}, '{}'::jsonb) || ${JSON.stringify({
          confirmedBy: context.userId,
          confirmedAt: new Date().toISOString(),
          bankProvider: context.userName || context.userEmail,
        })}::jsonb`,
      })
      .where(eq(payments.id, body.paymentId))
      .returning();

    if (!updated) {
      return apiError('Payment not found', 404);
    }

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error confirming escrow deposit:', error);
    return apiError('Failed to confirm escrow deposit', 500);
  }
}
