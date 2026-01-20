import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { payments } from '@/lib/db/schema';
import { sql, eq, and, desc, or, like } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const referenceType = searchParams.get('type'); // 'transaction' or 'bank'

    // Get all payments with transaction references
    let query = db
      .select({
        paymentId: payments.id,
        paymentNumber: payments.paymentNumber,
        invoiceId: payments.invoiceId,
        amount: payments.amount,
        currency: payments.currency,
        status: payments.status,
        paymentMethod: payments.paymentMethod,
        transactionId: payments.transactionId,
        bankReference: payments.bankReference,
        paymentDate: payments.paymentDate,
        createdAt: payments.createdAt,
        updatedAt: payments.updatedAt,
        metadata: sql<Record<string, any>>`COALESCE(${payments.metadata}, '{}'::jsonb)`,
      })
      .from(payments)
      .where(
        and(
          or(
            sql`${payments.transactionId} IS NOT NULL`,
            sql`${payments.bankReference} IS NOT NULL`
          ),
          ...(search
            ? [or(
                like(payments.transactionId, `%${search}%`),
                like(payments.bankReference, `%${search}%`),
                like(payments.paymentNumber, `%${search}%`)
              )]
            : []),
          ...(referenceType === 'transaction'
            ? [sql`${payments.transactionId} IS NOT NULL`]
            : referenceType === 'bank'
            ? [sql`${payments.bankReference} IS NOT NULL`]
            : [])
        )
      )
      .orderBy(desc(payments.updatedAt));

    const transactions = await query;

    // Group by reference type
    const byType = {
      transaction: transactions.filter(t => t.transactionId).length,
      bank: transactions.filter(t => t.bankReference).length,
      both: transactions.filter(t => t.transactionId && t.bankReference).length,
    };

    return apiSuccess({
      transactions,
      summary: {
        total: transactions.length,
        byType,
      },
    });
  } catch (error) {
    console.error('Error fetching transaction references:', error);
    return apiError('Failed to fetch transaction references', 500);
  }
}

export async function PATCH(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  try {
    const body = await parseJsonBody<{
      paymentId: string;
      transactionId?: string;
      bankReference?: string;
      notes?: string;
    }>(request);

    if (!body || !body.paymentId) {
      return apiError('Missing required field: paymentId', 400);
    }

    if (!body.transactionId && !body.bankReference) {
      return apiError('At least one of transactionId or bankReference must be provided', 400);
    }

    // Get current payment
    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.id, body.paymentId))
      .limit(1);

    if (!payment) {
      return apiError('Payment not found', 404);
    }

    // Update references
    const updateData: any = {
      updatedAt: new Date(),
    };

    if (body.transactionId) {
      updateData.transactionId = body.transactionId;
    }

    if (body.bankReference) {
      updateData.bankReference = body.bankReference;
    }

    if (body.notes) {
      updateData.notes = body.notes;
    }

    // Track reference updates in metadata
    const currentMetadata = (payment.metadata as Record<string, any>) || {};
    const referenceHistory = currentMetadata.referenceHistory || [];
    
    if (body.transactionId && body.transactionId !== payment.transactionId) {
      referenceHistory.push({
        type: 'transaction',
        oldValue: payment.transactionId,
        newValue: body.transactionId,
        updatedBy: context.userId,
        updatedAt: new Date().toISOString(),
      });
    }

    if (body.bankReference && body.bankReference !== payment.bankReference) {
      referenceHistory.push({
        type: 'bank',
        oldValue: payment.bankReference,
        newValue: body.bankReference,
        updatedBy: context.userId,
        updatedAt: new Date().toISOString(),
      });
    }

    updateData.metadata = sql`COALESCE(${payments.metadata}, '{}'::jsonb) || ${JSON.stringify({
      ...currentMetadata,
      referenceHistory,
      lastReferenceUpdate: {
        updatedBy: context.userId,
        updatedAt: new Date().toISOString(),
      },
    })}::jsonb`;

    const [updated] = await db
      .update(payments)
      .set(updateData)
      .where(eq(payments.id, body.paymentId))
      .returning();

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating transaction references:', error);
    return apiError('Failed to update transaction references', 500);
  }
}
