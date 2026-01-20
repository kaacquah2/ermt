import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { processPayment } from '@/lib/integrations/payment/payment.service';
import { db } from '@/lib/proxy';
import { systemSettings } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  try {
    // DB-backed integration config read (source of truth for deployment mode/config)
    await db
      .select({ key: systemSettings.key })
      .from(systemSettings)
      .where(eq(systemSettings.key, 'integration_payment'))
      .limit(1);

    const body = await parseJsonBody<{
      amount: number;
      currency: string;
      invoiceId: string;
      buyerId: string;
      paymentMethod: 'bank-transfer' | 'credit-card' | 'wire-transfer';
      metadata?: Record<string, any>;
    }>(request);

    if (!body || !body.amount || !body.currency || !body.invoiceId || !body.buyerId || !body.paymentMethod) {
      return apiError(
        'Missing required fields: amount, currency, invoiceId, buyerId, paymentMethod',
        400
      );
    }

    const result = await processPayment({
      amount: body.amount,
      currency: body.currency,
      invoiceId: body.invoiceId,
      buyerId: body.buyerId,
      paymentMethod: body.paymentMethod,
      metadata: body.metadata,
    });

    return apiSuccess(result);
  } catch (error) {
    console.error('Error processing payment:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to process payment',
      500
    );
  }
}
