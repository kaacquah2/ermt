import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, producerInventory, shipments } from '@/lib/db/schema';
import { sql, eq, and, isNotNull, or } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-contracts')) {
    return apiError('Forbidden', 403);
  }

  try {
    // Get contracts with their inventory readiness status
    const contractsReadiness = await db
      .select({
        contractId: contracts.id,
        contractNumber: contracts.contractNumber,
        producerId: contracts.producerId,
        commodity: contracts.commodity,
        quantity: contracts.quantity,
        unit: contracts.unit,
        totalValue: contracts.totalValue,
        status: contracts.status,
        shipDate: contracts.shipDate,
        deliveryDate: contracts.deliveryDate,
        // Calculate reserved inventory for this contract
        reservedInventory: sql<number>`COALESCE((
          SELECT SUM(CAST(${producerInventory.quantity} AS DECIMAL))
          FROM ${producerInventory}
          WHERE ${producerInventory.reservedForContractId} = ${contracts.id}
          AND ${producerInventory.status} = 'reserved'
        ), 0)`,
        // Calculate available inventory from producer
        availableInventory: sql<number>`COALESCE((
          SELECT SUM(CAST(${producerInventory.quantity} AS DECIMAL))
          FROM ${producerInventory}
          WHERE ${producerInventory.producerId} = ${contracts.producerId}
          AND ${producerInventory.commodity} = ${contracts.commodity}
          AND ${producerInventory.status} = 'available'
          AND ${producerInventory.reservedForContractId} IS NULL
        ), 0)`,
        // Check if shipment exists
        hasShipment: sql<boolean>`EXISTS(
          SELECT 1 FROM ${shipments}
          WHERE ${shipments.contractId} = ${contracts.id}
        )`,
        // Shipment status if exists
        shipmentStatus: sql<string | null>`(
          SELECT ${shipments.status}
          FROM ${shipments}
          WHERE ${shipments.contractId} = ${contracts.id}
          LIMIT 1
        )`,
      })
      .from(contracts)
      .where(
        or(
          eq(contracts.status, 'pending'),
          eq(contracts.status, 'active')
        )
      );

    // Calculate readiness status for each contract
    const readinessData = contractsReadiness.map(c => {
      const requiredQty = Number(c.quantity);
      const reservedQty = Number(c.reservedInventory || 0);
      const availableQty = Number(c.availableInventory || 0);
      const totalAvailable = reservedQty + availableQty;
      
      // Readiness percentage
      const readinessPercent = requiredQty > 0 
        ? (totalAvailable / requiredQty) * 100 
        : 0;
      
      // Determine readiness status
      let readinessStatus: 'ready' | 'partial' | 'insufficient' | 'not-started';
      if (readinessPercent >= 100) {
        readinessStatus = 'ready';
      } else if (readinessPercent >= 50) {
        readinessStatus = 'partial';
      } else if (readinessPercent > 0) {
        readinessStatus = 'insufficient';
      } else {
        readinessStatus = 'not-started';
      }

      // Check if deadline is approaching (within 7 days)
      const shipDate = c.shipDate ? new Date(c.shipDate) : null;
      const daysUntilShip = shipDate 
        ? Math.ceil((shipDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;
      
      const isDeadlineApproaching = daysUntilShip !== null && daysUntilShip <= 7 && daysUntilShip >= 0;
      const isOverdue = daysUntilShip !== null && daysUntilShip < 0;

      return {
        contractId: c.contractId,
        contractNumber: c.contractNumber,
        producerId: c.producerId,
        commodity: c.commodity,
        requiredQuantity: requiredQty,
        unit: c.unit,
        totalValue: Number(c.totalValue),
        status: c.status,
        shipDate: c.shipDate,
        deliveryDate: c.deliveryDate,
        reservedInventory: reservedQty,
        availableInventory: availableQty,
        totalAvailable: totalAvailable,
        shortage: Math.max(0, requiredQty - totalAvailable),
        readinessPercent: Math.min(readinessPercent, 100),
        readinessStatus,
        hasShipment: c.hasShipment,
        shipmentStatus: c.shipmentStatus,
        daysUntilShip,
        isDeadlineApproaching,
        isOverdue,
        priority: isOverdue ? 'critical' : isDeadlineApproaching ? 'high' : readinessStatus === 'insufficient' ? 'medium' : 'low',
      };
    });

    // Sort by priority (critical first, then by deadline)
    readinessData.sort((a, b) => {
      const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      if (priorityOrder[a.priority as keyof typeof priorityOrder] !== priorityOrder[b.priority as keyof typeof priorityOrder]) {
        return priorityOrder[b.priority as keyof typeof priorityOrder] - priorityOrder[a.priority as keyof typeof priorityOrder];
      }
      if (a.daysUntilShip !== null && b.daysUntilShip !== null) {
        return a.daysUntilShip - b.daysUntilShip;
      }
      return 0;
    });

    return apiSuccess({
      contracts: readinessData,
      summary: {
        total: readinessData.length,
        ready: readinessData.filter(c => c.readinessStatus === 'ready').length,
        partial: readinessData.filter(c => c.readinessStatus === 'partial').length,
        insufficient: readinessData.filter(c => c.readinessStatus === 'insufficient').length,
        notStarted: readinessData.filter(c => c.readinessStatus === 'not-started').length,
        deadlineApproaching: readinessData.filter(c => c.isDeadlineApproaching).length,
        overdue: readinessData.filter(c => c.isOverdue).length,
      },
    });
  } catch (error) {
    console.error('Error fetching inventory readiness:', error);
    return apiError('Failed to fetch inventory readiness', 500);
  }
}
