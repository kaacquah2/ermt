import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { payments, invoices, contracts, users } from '@/lib/db/schema';
import { sql, eq, and, desc } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createDualControlRequest } from '@/lib/dual-control';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    // Get escrow payments that are confirmed and ready for release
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
        transactionId: payments.transactionId,
        bankReference: payments.bankReference,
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
          sql`${payments.status} IN ('confirmed', 'processing')`,
          ...(status ? [eq(payments.status, status as 'pending' | 'processing' | 'confirmed' | 'completed' | 'failed' | 'refunded')] : [])
        )
      )
      .orderBy(desc(payments.createdAt));

    const releases = await query;

    // Calculate summary
    const summary = {
      total: releases.length,
      readyForRelease: releases.filter(r => r.status === 'confirmed').length,
      processing: releases.filter(r => r.status === 'processing').length,
      totalAmount: releases.reduce((sum, r) => sum + Number(r.amount || 0), 0),
    };

    return apiSuccess({
      releases,
      summary,
    });
  } catch (error) {
    console.error('Error fetching fund releases:', error);
    return apiError('Failed to fetch fund releases', 500);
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
      milestone: string;
      releaseAmount?: number;
      releaseReference: string;
      notes?: string;
      approverId?: string;
    }>(request);

    if (!body || !body.paymentId || !body.milestone || !body.releaseReference) {
      return apiError('Missing required fields: paymentId, milestone, releaseReference', 400);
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

    // Dual control is mandatory for releases (four-eyes principle)
    let approverId = body.approverId;
    if (!approverId) {
      const [defaultApprover] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.role, 'Finance Manager' as any), eq(users.isActive, true)))
        .limit(1);

      approverId = defaultApprover?.id;
    }

    if (!approverId) {
      return apiError('No approver available. Provide approverId or create an active Finance Manager user.', 400);
    }

    if (approverId === context.userId) {
      return apiError('Initiator and approver must be different users', 400);
    }

    const requestRecord = await createDualControlRequest(
      'release_payment',
      context.userId,
      approverId,
      body.paymentId,
      'payment',
      {
        paymentId: body.paymentId,
        milestone: body.milestone,
        releaseAmount: body.releaseAmount,
        releaseReference: body.releaseReference,
        notes: body.notes,
      }
    );

    const reqMeta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'PAYMENT_RELEASE_REQUESTED',
      entityType: 'payment',
      entityId: body.paymentId,
      metadata: {
        dualControlRequestId: requestRecord.id,
        approverId,
        milestone: body.milestone,
        releaseReference: body.releaseReference,
        releaseAmount: body.releaseAmount,
      },
      ...reqMeta,
    });

    return apiSuccess(
      {
        message: 'Release request created. Awaiting dual-control approval.',
        requestId: requestRecord.id,
        approverId,
      },
      202
    );
  } catch (error) {
    console.error('Error releasing funds:', error);
    return apiError('Failed to release funds', 500);
  }
}
