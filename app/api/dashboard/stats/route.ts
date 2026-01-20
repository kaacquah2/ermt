import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, shipments, invoices, payments, producers, buyers } from '@/lib/db/schema';
import { eq, and, sql, gte, lte } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-dashboard')) {
    return apiError('Forbidden', 403);
  }

  try {
    // Get date range (last 30 days by default)
    const { searchParams } = new URL(request.url);
    const days = parseInt(searchParams.get('days') || '30');
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Total contracts
    const totalContracts = await db.select({ count: sql<number>`count(*)` }).from(contracts);
    const activeContracts = await db
      .select({ count: sql<number>`count(*)` })
      .from(contracts)
      .where(eq(contracts.status, 'active'));

    // Total shipments
    const totalShipments = await db.select({ count: sql<number>`count(*)` }).from(shipments);
    const inTransitShipments = await db
      .select({ count: sql<number>`count(*)` })
      .from(shipments)
      .where(eq(shipments.status, 'in-transit'));

    // Financial stats
    const totalInvoices = await db.select({ count: sql<number>`count(*)` }).from(invoices);
    const paidInvoices = await db
      .select({ count: sql<number>`count(*)` })
      .from(invoices)
      .where(eq(invoices.status, 'paid'));

    const totalRevenue = await db
      .select({ total: sql<number>`sum(${invoices.amount})` })
      .from(invoices)
      .where(eq(invoices.status, 'paid'));

    const outstandingAmount = await db
      .select({ total: sql<number>`sum(${invoices.amount} - ${invoices.paidAmount})` })
      .from(invoices)
      .where(
        and(
          sql`${invoices.status} IN ('pending', 'sent', 'partially-paid')`
        )
      );

    // Producers and buyers
    const totalProducers = await db.select({ count: sql<number>`count(*)` }).from(producers);
    const totalBuyers = await db.select({ count: sql<number>`count(*)` }).from(buyers);

    // Recent activity (contracts created in date range)
    const recentContracts = await db
      .select({ count: sql<number>`count(*)` })
      .from(contracts)
      .where(gte(contracts.createdAt, startDate));

    return apiSuccess({
      contracts: {
        total: Number(totalContracts[0]?.count || 0),
        active: Number(activeContracts[0]?.count || 0),
        recent: Number(recentContracts[0]?.count || 0),
      },
      shipments: {
        total: Number(totalShipments[0]?.count || 0),
        inTransit: Number(inTransitShipments[0]?.count || 0),
      },
      financial: {
        totalInvoices: Number(totalInvoices[0]?.count || 0),
        paidInvoices: Number(paidInvoices[0]?.count || 0),
        totalRevenue: Number(totalRevenue[0]?.total || 0),
        outstandingAmount: Number(outstandingAmount[0]?.total || 0),
      },
      entities: {
        producers: Number(totalProducers[0]?.count || 0),
        buyers: Number(totalBuyers[0]?.count || 0),
      },
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return apiError('Failed to fetch dashboard stats', 500);
  }
}
