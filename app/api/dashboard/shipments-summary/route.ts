import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { shipments } from '@/lib/db/schema';
import { sql, eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-dashboard')) {
    return apiError('Forbidden', 403);
  }

  try {
    // Shipments by status
    const byStatus = await db
      .select({
        status: shipments.status,
        count: sql<number>`count(*)`,
        totalQuantity: sql<number>`sum(${shipments.quantity})`,
      })
      .from(shipments)
      .groupBy(shipments.status);

    // Shipments by commodity
    const byCommodity = await db
      .select({
        commodity: shipments.commodity,
        count: sql<number>`count(*)`,
        totalQuantity: sql<number>`sum(${shipments.quantity})`,
      })
      .from(shipments)
      .groupBy(shipments.commodity)
      .limit(10);

    // Total quantity shipped
    const totalQuantity = await db
      .select({ total: sql<number>`sum(${shipments.quantity})` })
      .from(shipments);

    return apiSuccess({
      byStatus: byStatus.map(s => ({
        status: s.status,
        count: Number(s.count),
        totalQuantity: Number(s.totalQuantity || 0),
      })),
      byCommodity: byCommodity.map(c => ({
        commodity: c.commodity,
        count: Number(c.count),
        totalQuantity: Number(c.totalQuantity || 0),
      })),
      totalQuantity: Number(totalQuantity[0]?.total || 0),
    });
  } catch (error) {
    console.error('Error fetching shipments summary:', error);
    return apiError('Failed to fetch shipments summary', 500);
  }
}
