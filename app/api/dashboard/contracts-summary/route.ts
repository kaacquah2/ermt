import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts } from '@/lib/db/schema';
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
    // Contracts by status
    const byStatus = await db
      .select({
        status: contracts.status,
        count: sql<number>`count(*)`,
        totalValue: sql<number>`sum(${contracts.totalValue})`,
      })
      .from(contracts)
      .groupBy(contracts.status);

    // Contracts by commodity
    const byCommodity = await db
      .select({
        commodity: contracts.commodity,
        count: sql<number>`count(*)`,
        totalValue: sql<number>`sum(${contracts.totalValue})`,
      })
      .from(contracts)
      .groupBy(contracts.commodity)
      .limit(10);

    // Total contract value
    const totalValue = await db
      .select({ total: sql<number>`sum(${contracts.totalValue})` })
      .from(contracts);

    return apiSuccess({
      byStatus: byStatus.map(s => ({
        status: s.status,
        count: Number(s.count),
        totalValue: Number(s.totalValue || 0),
      })),
      byCommodity: byCommodity.map(c => ({
        commodity: c.commodity,
        count: Number(c.count),
        totalValue: Number(c.totalValue || 0),
      })),
      totalValue: Number(totalValue[0]?.total || 0),
    });
  } catch (error) {
    console.error('Error fetching contracts summary:', error);
    return apiError('Failed to fetch contracts summary', 500);
  }
}
