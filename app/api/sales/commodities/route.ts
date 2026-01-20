import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { producerInventory, contracts, producers } from '@/lib/db/schema';
import { sql, eq, and, isNull } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-contracts')) {
    return apiError('Forbidden', 403);
  }

  try {
    // Get all available commodities with pricing and availability
    const commodities = await db
      .select({
        commodity: producerInventory.commodity,
        unit: producerInventory.unit,
        // Total available quantity
        totalAvailable: sql<number>`COALESCE(SUM(
          CASE 
            WHEN ${producerInventory.status} = 'available' 
            AND ${producerInventory.reservedForContractId} IS NULL 
            THEN CAST(${producerInventory.quantity} AS DECIMAL)
            ELSE 0
          END
        ), 0)`,
        // Average unit price from recent contracts (last 6 months)
        averagePrice: sql<number>`COALESCE((
          SELECT AVG(CAST(${contracts.unitPrice} AS DECIMAL))
          FROM ${contracts}
          WHERE ${contracts.commodity} = ${producerInventory.commodity}
          AND ${contracts.status} IN ('active', 'completed', 'shipped')
          AND ${contracts.createdAt} >= NOW() - INTERVAL '6 months'
        ), 0)`,
        // Minimum price from recent contracts
        minPrice: sql<number>`COALESCE((
          SELECT MIN(CAST(${contracts.unitPrice} AS DECIMAL))
          FROM ${contracts}
          WHERE ${contracts.commodity} = ${producerInventory.commodity}
          AND ${contracts.status} IN ('active', 'completed', 'shipped')
          AND ${contracts.createdAt} >= NOW() - INTERVAL '6 months'
        ), 0)`,
        // Maximum price from recent contracts
        maxPrice: sql<number>`COALESCE((
          SELECT MAX(CAST(${contracts.unitPrice} AS DECIMAL))
          FROM ${contracts}
          WHERE ${contracts.commodity} = ${producerInventory.commodity}
          AND ${contracts.status} IN ('active', 'completed', 'shipped')
          AND ${contracts.createdAt} >= NOW() - INTERVAL '6 months'
        ), 0)`,
        // Number of active contracts
        activeContracts: sql<number>`(
          SELECT COUNT(*)
          FROM ${contracts}
          WHERE ${contracts.commodity} = ${producerInventory.commodity}
          AND ${contracts.status} IN ('active', 'pending')
        )`,
        // Number of producers offering this commodity
        producerCount: sql<number>`COUNT(DISTINCT ${producerInventory.producerId})`,
      })
      .from(producerInventory)
      .where(
        and(
          eq(producerInventory.status, 'available'),
          isNull(producerInventory.reservedForContractId)
        )
      )
      .groupBy(producerInventory.commodity, producerInventory.unit);

    // Get quality grades for each commodity
    const commoditiesWithDetails = await Promise.all(
      commodities.map(async (c) => {
        // Get quality grades available
        const qualityGrades = await db
          .selectDistinct({
            qualityGrade: producerInventory.qualityGrade,
          })
          .from(producerInventory)
          .where(
            and(
              eq(producerInventory.commodity, c.commodity),
              eq(producerInventory.status, 'available'),
              isNull(producerInventory.reservedForContractId)
            )
          );

        return {
          commodity: c.commodity,
          unit: c.unit,
          totalAvailable: Number(c.totalAvailable || 0),
          averagePrice: Number(c.averagePrice || 0),
          minPrice: Number(c.minPrice || 0),
          maxPrice: Number(c.maxPrice || 0),
          activeContracts: Number(c.activeContracts || 0),
          producerCount: Number(c.producerCount || 0),
          qualityGrades: qualityGrades
            .map(q => q.qualityGrade)
            .filter(Boolean) as string[],
          priceRange: Number(c.maxPrice || 0) > 0 
            ? `${Number(c.minPrice || 0).toFixed(2)} - ${Number(c.maxPrice || 0).toFixed(2)}`
            : 'No recent pricing',
        };
      })
    );

    // Sort by total available quantity (most available first)
    commoditiesWithDetails.sort((a, b) => b.totalAvailable - a.totalAvailable);

    return apiSuccess({
      commodities: commoditiesWithDetails,
      summary: {
        totalCommodities: commoditiesWithDetails.length,
        totalAvailable: commoditiesWithDetails.reduce((sum, c) => sum + c.totalAvailable, 0),
        commoditiesWithPricing: commoditiesWithDetails.filter(c => c.averagePrice > 0).length,
      },
    });
  } catch (error) {
    console.error('Error fetching commodities:', error);
    return apiError('Failed to fetch commodities', 500);
  }
}
