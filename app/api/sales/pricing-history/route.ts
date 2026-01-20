import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts } from '@/lib/db/schema';
import { sql, eq, and, gte } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-contracts')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const commodity = searchParams.get('commodity');
    const months = parseInt(searchParams.get('months') || '12');

    // Get pricing history for commodities
    const conditions = [
      gte(contracts.createdAt, sql`NOW() - INTERVAL '${months} months'`),
      sql`${contracts.status} IN ('active', 'completed', 'shipped')`
    ];
    
    if (commodity) {
      conditions.push(eq(contracts.commodity, commodity));
    }

    const pricingData = await db
      .select({
        commodity: contracts.commodity,
        unit: contracts.unit,
        unitPrice: contracts.unitPrice,
        currency: contracts.currency,
        quantity: contracts.quantity,
        totalValue: contracts.totalValue,
        destination: contracts.destination,
        contractNumber: contracts.contractNumber,
        status: contracts.status,
        createdAt: contracts.createdAt,
        buyerId: contracts.buyerId,
      })
      .from(contracts)
      .where(and(...conditions))
      .orderBy(contracts.createdAt);

    // Group by commodity and calculate statistics
    const commodityStats: Record<string, {
      commodity: string;
      unit: string;
      prices: Array<{
        date: string;
        price: number;
        quantity: number;
        destination: string;
        contractNumber: string;
      }>;
      averagePrice: number;
      minPrice: number;
      maxPrice: number;
      priceTrend: 'up' | 'down' | 'stable';
      recentPrice: number;
      oldPrice: number;
    }> = {};

    pricingData.forEach(contract => {
      const key = `${contract.commodity}_${contract.unit}`;
      if (!commodityStats[key]) {
        commodityStats[key] = {
          commodity: contract.commodity,
          unit: contract.unit,
          prices: [],
          averagePrice: 0,
          minPrice: 0,
          maxPrice: 0,
          priceTrend: 'stable',
          recentPrice: 0,
          oldPrice: 0,
        };
      }

      const price = Number(contract.unitPrice || 0);
      commodityStats[key].prices.push({
        date: contract.createdAt?.toISOString() || '',
        price,
        quantity: Number(contract.quantity || 0),
        destination: contract.destination,
        contractNumber: contract.contractNumber,
      });
    });

    // Calculate statistics for each commodity
    const commodities = Object.values(commodityStats).map(stat => {
      const prices = stat.prices.map(p => p.price).filter(p => p > 0);
      
      if (prices.length === 0) {
        return {
          ...stat,
          averagePrice: 0,
          minPrice: 0,
          maxPrice: 0,
          priceTrend: 'stable' as const,
          recentPrice: 0,
          oldPrice: 0,
        };
      }

      const averagePrice = prices.reduce((sum, p) => sum + p, 0) / prices.length;
      const minPrice = Math.min(...prices);
      const maxPrice = Math.max(...prices);

      // Determine price trend (compare first half vs second half)
      const sortedPrices = [...prices].sort((a, b) => a - b);
      const midPoint = Math.floor(sortedPrices.length / 2);
      const firstHalf = sortedPrices.slice(0, midPoint);
      const secondHalf = sortedPrices.slice(midPoint);
      const firstHalfAvg = firstHalf.reduce((sum, p) => sum + p, 0) / firstHalf.length;
      const secondHalfAvg = secondHalf.reduce((sum, p) => sum + p, 0) / secondHalf.length;
      
      let priceTrend: 'up' | 'down' | 'stable' = 'stable';
      if (secondHalfAvg > firstHalfAvg * 1.05) {
        priceTrend = 'up';
      } else if (secondHalfAvg < firstHalfAvg * 0.95) {
        priceTrend = 'down';
      }

      // Get recent and old prices
      const sortedByDate = [...stat.prices].sort((a, b) => 
        new Date(a.date).getTime() - new Date(b.date).getTime()
      );
      const recentPrice = sortedByDate.length > 0 
        ? sortedByDate[sortedByDate.length - 1].price 
        : 0;
      const oldPrice = sortedByDate.length > 0 
        ? sortedByDate[0].price 
        : 0;

      return {
        ...stat,
        averagePrice,
        minPrice,
        maxPrice,
        priceTrend,
        recentPrice,
        oldPrice,
        priceChange: recentPrice > 0 && oldPrice > 0 
          ? ((recentPrice - oldPrice) / oldPrice) * 100 
          : 0,
      };
    });

    // Sort by commodity name
    commodities.sort((a, b) => a.commodity.localeCompare(b.commodity));

    return apiSuccess({
      commodities,
      summary: {
        totalCommodities: commodities.length,
        totalContracts: pricingData.length,
        periodMonths: months,
      },
    });
  } catch (error) {
    console.error('Error fetching pricing history:', error);
    return apiError('Failed to fetch pricing history', 500);
  }
}
