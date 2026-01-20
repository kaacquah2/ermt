import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { producers, contracts, producerInventory } from '@/lib/db/schema';
import { sql, eq, and, isNull } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-producers')) {
    return apiError('Forbidden', 403);
  }

  try {
    // Get all producers with their capacity and current utilization
    const producerCapacity = await db
      .select({
        producerId: producers.id,
        producerName: producers.name,
        commodity: producers.commodity,
        totalCapacity: producers.capacity,
        location: producers.location,
        city: producers.city,
        country: producers.country,
        status: producers.status,
        rating: producers.rating,
        // Calculate reserved inventory (for active contracts)
        reservedQuantity: sql<number>`COALESCE((
          SELECT SUM(CAST(${producerInventory.quantity} AS DECIMAL))
          FROM ${producerInventory}
          WHERE ${producerInventory.producerId} = ${producers.id}
          AND ${producerInventory.reservedForContractId} IS NOT NULL
          AND ${producerInventory.status} = 'reserved'
        ), 0)`,
        // Calculate available inventory
        availableQuantity: sql<number>`COALESCE((
          SELECT SUM(CAST(${producerInventory.quantity} AS DECIMAL))
          FROM ${producerInventory}
          WHERE ${producerInventory.producerId} = ${producers.id}
          AND ${producerInventory.status} = 'available'
        ), 0)`,
        // Calculate active contracts quantity
        activeContractsQuantity: sql<number>`COALESCE((
          SELECT SUM(CAST(${contracts.quantity} AS DECIMAL))
          FROM ${contracts}
          WHERE ${contracts.producerId} = ${producers.id}
          AND ${contracts.status} IN ('active', 'pending')
        ), 0)`,
        // Count active contracts
        activeContractsCount: sql<number>`(
          SELECT COUNT(*)
          FROM ${contracts}
          WHERE ${contracts.producerId} = ${producers.id}
          AND ${contracts.status} IN ('active', 'pending')
        )`,
      })
      .from(producers)
      .where(eq(producers.status, 'active'));

    // Calculate utilization and availability
    const capacityData = producerCapacity.map(p => {
      const totalCapacity = Number(p.totalCapacity || 0);
      const reservedQty = Number(p.reservedQuantity || 0);
      const availableQty = Number(p.availableQuantity || 0);
      const activeContractsQty = Number(p.activeContractsQuantity || 0);
      
      // Utilization = (reserved + active contracts) / capacity
      const utilization = totalCapacity > 0 
        ? ((reservedQty + activeContractsQty) / totalCapacity) * 100 
        : 0;
      
      // Available capacity = capacity - (reserved + active contracts)
      const availableCapacity = totalCapacity - (reservedQty + activeContractsQty);
      
      return {
        producerId: p.producerId,
        producerName: p.producerName,
        commodity: p.commodity,
        location: p.location,
        city: p.city,
        country: p.country,
        status: p.status,
        rating: Number(p.rating || 0),
        totalCapacity,
        reservedQuantity: reservedQty,
        availableQuantity: availableQty,
        activeContractsQuantity: activeContractsQty,
        activeContractsCount: Number(p.activeContractsCount || 0),
        utilization: Math.min(utilization, 100), // Cap at 100%
        availableCapacity: Math.max(availableCapacity, 0), // Don't go negative
        capacityStatus: utilization >= 90 ? 'critical' : utilization >= 70 ? 'warning' : 'good',
      };
    });

    // Sort by utilization (highest first) to show capacity issues first
    capacityData.sort((a, b) => b.utilization - a.utilization);

    return apiSuccess({
      producers: capacityData,
      summary: {
        totalProducers: capacityData.length,
        totalCapacity: capacityData.reduce((sum, p) => sum + p.totalCapacity, 0),
        totalUtilized: capacityData.reduce((sum, p) => sum + (p.reservedQuantity + p.activeContractsQuantity), 0),
        averageUtilization: capacityData.length > 0
          ? capacityData.reduce((sum, p) => sum + p.utilization, 0) / capacityData.length
          : 0,
        criticalProducers: capacityData.filter(p => p.capacityStatus === 'critical').length,
        warningProducers: capacityData.filter(p => p.capacityStatus === 'warning').length,
      },
    });
  } catch (error) {
    console.error('Error fetching producer capacity:', error);
    return apiError('Failed to fetch producer capacity', 500);
  }
}
