import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { batchAdjustments, contracts, buyers, shipments, invoices, payments, warehouseBatches } from '@/lib/db/schema';
import { sql, eq, and, gte, desc, asc, inArray } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Executive analytics are restricted to Super Admin (enterprise control plane).
  if (!hasPermission(context.userRole, 'view-dashboard') || context.userRole !== 'Super Admin') {
    return apiError('Forbidden', 403);
  }

  try {
    // Large contracts (over $500K) pending approval
    const largeContracts = await db
      .select({
        id: contracts.id,
        contractNumber: contracts.contractNumber,
        totalValue: contracts.totalValue,
        status: contracts.status,
        commodity: contracts.commodity,
        destination: contracts.destination,
        createdAt: contracts.createdAt,
        buyerId: contracts.buyerId,
      })
      .from(contracts)
      .where(
        and(
          gte(sql`CAST(${contracts.totalValue} AS DECIMAL)`, 500000),
          eq(contracts.status, 'pending')
        )
      )
      .orderBy(desc(contracts.totalValue))
      .limit(10);

    // Country performance analytics
    const countryPerformance = await db
      .select({
        destination: contracts.destination,
        contractCount: sql<number>`count(*)`,
        totalValue: sql<number>`sum(CAST(${contracts.totalValue} AS DECIMAL))`,
        avgValue: sql<number>`avg(CAST(${contracts.totalValue} AS DECIMAL))`,
        completedCount: sql<number>`count(CASE WHEN ${contracts.status} = 'completed' THEN 1 END)`,
      })
      .from(contracts)
      .groupBy(contracts.destination)
      .orderBy(desc(sql<number>`sum(CAST(${contracts.totalValue} AS DECIMAL))`))
      .limit(10);

    // Buyer performance analytics
    const buyerPerformance = await db
      .select({
        buyerId: contracts.buyerId,
        buyerName: buyers.name,
        buyerCountry: buyers.country,
        contractCount: sql<number>`count(*)`,
        totalValue: sql<number>`sum(CAST(${contracts.totalValue} AS DECIMAL))`,
        avgValue: sql<number>`avg(CAST(${contracts.totalValue} AS DECIMAL))`,
        completedCount: sql<number>`count(CASE WHEN ${contracts.status} = 'completed' THEN 1 END)`,
        pendingPayments: sql<number>`COALESCE((
          SELECT SUM(CAST(${invoices.amount} AS DECIMAL) - CAST(${invoices.paidAmount} AS DECIMAL))
          FROM ${invoices}
          WHERE ${invoices.buyerId} = ${contracts.buyerId}
          AND ${invoices.status} != 'paid'
        ), 0)`,
      })
      .from(contracts)
      .leftJoin(buyers, eq(contracts.buyerId, buyers.id))
      .groupBy(contracts.buyerId, buyers.name, buyers.country)
      .orderBy(desc(sql<number>`sum(CAST(${contracts.totalValue} AS DECIMAL))`))
      .limit(10);

    // Risk alerts
    const riskAlerts: Array<{
      type: string;
      severity: 'high' | 'medium' | 'low';
      message: string;
      count: number;
      value?: number;
    }> = [];

    // Under-delivery risk (linear-to-shipDate based on activatedAt vs delivered-to-warehouse)
    try {
      const now = new Date();
      const upcoming = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const thresholdPercent = 0.1;

      const candidates = await db
        .select({
          id: contracts.id,
          quantity: contracts.quantity,
          unit: contracts.unit,
          activatedAt: contracts.activatedAt,
          shipDate: contracts.shipDate,
        })
        .from(contracts)
        .where(
          and(
            eq(contracts.status, 'active' as any),
            sql`${contracts.activatedAt} IS NOT NULL`,
            sql`${contracts.shipDate} IS NOT NULL`,
            sql`${contracts.shipDate} >= NOW()`,
            sql`${contracts.shipDate} < NOW() + INTERVAL '7 days'`
          )
        )
        .limit(100);

      let flagged = 0;
      for (const c of candidates) {
        const activatedAt = c.activatedAt ? new Date(c.activatedAt as any) : null;
        const shipDate = c.shipDate ? new Date(c.shipDate as any) : null;
        if (!activatedAt || !shipDate) continue;
        const denom = shipDate.getTime() - activatedAt.getTime();
        if (denom <= 0) continue;
        const progress = clamp((now.getTime() - activatedAt.getTime()) / denom, 0, 1);
        const contractQty = Number(c.quantity || 0);
        if (contractQty <= 0) continue;
        const expectedByNow = contractQty * progress;

        const [batchesSum] = await db
          .select({ total: sql<number>`COALESCE(SUM(CAST(${warehouseBatches.netWeight} AS DECIMAL)), 0)` })
          .from(warehouseBatches)
          .where(eq(warehouseBatches.contractId, c.id));

        const [adjSum] = await db
          .select({ total: sql<number>`COALESCE(SUM(CAST(${batchAdjustments.qtyDelta} AS DECIMAL)), 0)` })
          .from(batchAdjustments)
          .innerJoin(warehouseBatches, eq(batchAdjustments.batchId, warehouseBatches.id))
          .where(eq(warehouseBatches.contractId, c.id));

        const actualDelivered = Number((batchesSum?.total as any) || 0) + Number((adjSum?.total as any) || 0);
        if (expectedByNow > 0 && actualDelivered < expectedByNow * (1 - thresholdPercent)) {
          flagged++;
        }
      }

      if (flagged > 0) {
        riskAlerts.push({
          type: 'under-delivery',
          severity: 'high',
          message: `${flagged} contracts at under-delivery risk (next 7 days)`,
          count: flagged,
        });
      }
    } catch (e) {
      // non-blocking
    }

    // Shrinkage risk (last 7 days, >2% of batch net weight or >100kg)
    try {
      const shrinkage = await db
        .select({
          count: sql<number>`COUNT(*)`,
        })
        .from(batchAdjustments)
        .innerJoin(warehouseBatches, eq(batchAdjustments.batchId, warehouseBatches.id))
        .where(
          and(
            eq(batchAdjustments.type, 'shrinkage' as any),
            sql`${batchAdjustments.createdAt} >= NOW() - INTERVAL '7 days'`,
            sql`CAST(ABS(CAST(${batchAdjustments.qtyDelta} AS DECIMAL)) AS DECIMAL) > 0`,
            sql`(
              (CAST(ABS(CAST(${batchAdjustments.qtyDelta} AS DECIMAL)) AS DECIMAL) / NULLIF(CAST(${warehouseBatches.netWeight} AS DECIMAL), 0)) > 0.02
              OR CAST(ABS(CAST(${batchAdjustments.qtyDelta} AS DECIMAL)) AS DECIMAL) > 100
            )`
          )
        );

      if (shrinkage[0]?.count && Number(shrinkage[0].count) > 0) {
        riskAlerts.push({
          type: 'shrinkage',
          severity: 'high',
          message: `${Number(shrinkage[0].count)} shrinkage anomalies detected (last 7 days)`,
          count: Number(shrinkage[0].count),
        });
      }
    } catch (e) {
      // non-blocking
    }

    // High-value pending contracts
    const highValuePending = await db
      .select({
        count: sql<number>`count(*)`,
        totalValue: sql<number>`sum(CAST(${contracts.totalValue} AS DECIMAL))`,
      })
      .from(contracts)
      .where(
        and(
          gte(sql`CAST(${contracts.totalValue} AS DECIMAL)`, 1000000),
          eq(contracts.status, 'pending')
        )
      );
    
    if (highValuePending[0]?.count && Number(highValuePending[0].count) > 0) {
      riskAlerts.push({
        type: 'high-value-pending',
        severity: 'high',
        message: `${highValuePending[0].count} high-value contracts (over $1M) pending approval`,
        count: Number(highValuePending[0].count),
        value: Number(highValuePending[0].totalValue || 0),
      });
    }

    // Overdue payments
    const overduePayments = await db
      .select({
        count: sql<number>`count(*)`,
        totalAmount: sql<number>`sum(CAST(${invoices.amount} AS DECIMAL) - CAST(${invoices.paidAmount} AS DECIMAL))`,
      })
      .from(invoices)
      .where(
        and(
          eq(invoices.status, 'overdue'),
          sql`CAST(${invoices.amount} AS DECIMAL) - CAST(${invoices.paidAmount} AS DECIMAL) > 0`
        )
      );

    if (overduePayments[0]?.count && Number(overduePayments[0].count) > 0) {
      riskAlerts.push({
        type: 'overdue-payments',
        severity: 'high',
        message: `${overduePayments[0].count} invoices with overdue payments`,
        count: Number(overduePayments[0].count),
        value: Number(overduePayments[0].totalAmount || 0),
      });
    }

    // Delayed shipments
    const delayedShipments = await db
      .select({
        count: sql<number>`count(*)`,
      })
      .from(shipments)
      .where(
        and(
          eq(shipments.status, 'delayed'),
          sql`${shipments.estimatedArrival} < NOW()`
        )
      );

    if (delayedShipments[0]?.count && Number(delayedShipments[0].count) > 0) {
      riskAlerts.push({
        type: 'delayed-shipments',
        severity: 'medium',
        message: `${delayedShipments[0].count} shipments are delayed`,
        count: Number(delayedShipments[0].count),
      });
    }

    // Buyers with high outstanding balances
    const highOutstandingBuyers = await db
      .select({
        buyerId: buyers.id,
        buyerName: buyers.name,
        outstanding: sql<number>`COALESCE((
          SELECT SUM(CAST(${invoices.amount} AS DECIMAL) - CAST(${invoices.paidAmount} AS DECIMAL))
          FROM ${invoices}
          WHERE ${invoices.buyerId} = ${buyers.id}
          AND ${invoices.status} != 'paid'
        ), 0)`,
      })
      .from(buyers)
      .having(sql`COALESCE((
        SELECT SUM(CAST(${invoices.amount} AS DECIMAL) - CAST(${invoices.paidAmount} AS DECIMAL))
        FROM ${invoices}
        WHERE ${invoices.buyerId} = ${buyers.id}
        AND ${invoices.status} != 'paid'
      ), 0) > 100000`);

    if (highOutstandingBuyers.length > 0) {
      riskAlerts.push({
        type: 'high-outstanding',
        severity: 'medium',
        message: `${highOutstandingBuyers.length} buyers with outstanding balances over $100K`,
        count: highOutstandingBuyers.length,
      });
    }

    return apiSuccess({
      largeContracts: largeContracts.map(c => ({
        id: c.id,
        contractNumber: c.contractNumber,
        totalValue: Number(c.totalValue),
        status: c.status,
        commodity: c.commodity,
        destination: c.destination,
        createdAt: c.createdAt,
        buyerId: c.buyerId,
      })),
      countryPerformance: countryPerformance.map(c => ({
        destination: c.destination,
        contractCount: Number(c.contractCount),
        totalValue: Number(c.totalValue || 0),
        avgValue: Number(c.avgValue || 0),
        completedCount: Number(c.completedCount || 0),
        completionRate: Number(c.contractCount) > 0 
          ? (Number(c.completedCount) / Number(c.contractCount)) * 100 
          : 0,
      })),
      buyerPerformance: buyerPerformance.map(b => ({
        buyerId: b.buyerId,
        buyerName: b.buyerName || 'Unknown',
        buyerCountry: b.buyerCountry || 'Unknown',
        contractCount: Number(b.contractCount),
        totalValue: Number(b.totalValue || 0),
        avgValue: Number(b.avgValue || 0),
        completedCount: Number(b.completedCount || 0),
        completionRate: Number(b.contractCount) > 0 
          ? (Number(b.completedCount) / Number(b.contractCount)) * 100 
          : 0,
        pendingPayments: Number(b.pendingPayments || 0),
      })),
      riskAlerts: riskAlerts.sort((a, b) => {
        const severityOrder = { high: 3, medium: 2, low: 1 };
        return severityOrder[b.severity] - severityOrder[a.severity];
      }),
    });
  } catch (error) {
    console.error('Error fetching CEO analytics:', error);
    return apiError('Failed to fetch CEO analytics', 500);
  }
}
