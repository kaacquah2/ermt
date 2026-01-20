import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { invoices, payments } from '@/lib/db/schema';
import { sql, eq, gte, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-dashboard')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const days = parseInt(searchParams.get('days') || '30');
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Invoices by status
    const byStatus = await db
      .select({
        status: invoices.status,
        count: sql<number>`count(*)`,
        totalAmount: sql<number>`sum(${invoices.amount})`,
      })
      .from(invoices)
      .groupBy(invoices.status);

    // Total revenue (paid invoices)
    const totalRevenue = await db
      .select({ total: sql<number>`sum(${invoices.amount})` })
      .from(invoices)
      .where(eq(invoices.status, 'paid'));

    // Outstanding amount
    const outstanding = await db
      .select({ total: sql<number>`sum(${invoices.amount} - ${invoices.paidAmount})` })
      .from(invoices)
      .where(
        and(
          sql`${invoices.status} IN ('pending', 'sent', 'partially-paid')`
        )
      );

    // Recent payments
    const recentPayments = await db
      .select({
        total: sql<number>`sum(${payments.amount})`,
        count: sql<number>`count(*)`,
      })
      .from(payments)
      .where(
        and(
          gte(payments.paymentDate || payments.createdAt, startDate),
          eq(payments.status, 'completed')
        )
      );

    // Payments by method
    const byPaymentMethod = await db
      .select({
        method: payments.paymentMethod,
        total: sql<number>`sum(${payments.amount})`,
        count: sql<number>`count(*)`,
      })
      .from(payments)
      .where(eq(payments.status, 'completed'))
      .groupBy(payments.paymentMethod);

    return apiSuccess({
      invoices: {
        byStatus: byStatus.map(s => ({
          status: s.status,
          count: Number(s.count),
          totalAmount: Number(s.totalAmount || 0),
        })),
      },
      revenue: {
        total: Number(totalRevenue[0]?.total || 0),
        outstanding: Number(outstanding[0]?.total || 0),
        recent: {
          amount: Number(recentPayments[0]?.total || 0),
          count: Number(recentPayments[0]?.count || 0),
        },
      },
      payments: {
        byMethod: byPaymentMethod.map(m => ({
          method: m.method,
          total: Number(m.total || 0),
          count: Number(m.count),
        })),
      },
    });
  } catch (error) {
    console.error('Error fetching financial summary:', error);
    return apiError('Failed to fetch financial summary', 500);
  }
}
