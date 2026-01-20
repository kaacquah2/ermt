import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { shipments, contracts, producers, buyers } from '@/lib/db/schema';
import { eq, inArray, and } from 'drizzle-orm';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-shipments')) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { searchParams } = new URL(request.url);
  const shipmentIds = searchParams.get('ids')?.split(',').filter(Boolean) || [];

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: any) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      // Send initial connection message
      send({ type: 'connected', message: 'Connected to shipment tracking stream' });

      // External portal scoping (producer/buyer must not see others' shipments)
      let scopedContractIds: string[] | null = null;
      if (context.userRole === 'Producer (Local Supplier)') {
        const [producer] = await db
          .select({ id: producers.id })
          .from(producers)
          .where(eq(producers.userId, context.userId))
          .limit(1);

        if (!producer) scopedContractIds = [];
        else {
          const rows = await db
            .select({ id: contracts.id })
            .from(contracts)
            .where(eq(contracts.producerId, producer.id));
          scopedContractIds = rows.map((r) => r.id);
        }
      } else if (context.userRole === 'Foreign Buyer') {
        const [buyer] = await db
          .select({ id: buyers.id })
          .from(buyers)
          .where(eq(buyers.userId, context.userId))
          .limit(1);

        if (!buyer) scopedContractIds = [];
        else {
          const rows = await db
            .select({ id: contracts.id })
            .from(contracts)
            .where(eq(contracts.buyerId, buyer.id));
          scopedContractIds = rows.map((r) => r.id);
        }
      }

      // Track previous states to detect changes
      const previousStates = new Map<string, any>();

      // Poll for shipment updates every 5 seconds
      const interval = setInterval(async () => {
        try {
          // Filter by shipment IDs if provided
          const conditions = [];
          if (shipmentIds.length > 0) {
            conditions.push(inArray(shipments.id, shipmentIds));
          } else {
            // Only track in-transit shipments by default
            conditions.push(eq(shipments.status, 'in-transit'));
          }

          if (scopedContractIds) {
            if (scopedContractIds.length === 0) {
              // No accessible contracts → no shipments visible
              for (const [id] of previousStates) previousStates.delete(id);
              return;
            }
            conditions.push(inArray(shipments.contractId, scopedContractIds));
          }
          
          const query = conditions.length > 0
            ? db.select().from(shipments).where(and(...conditions))
            : db.select().from(shipments);

          const currentShipments = await query;

          // Check for changes and send updates
          for (const shipment of currentShipments) {
            const previous = previousStates.get(shipment.id);
            
            if (!previous) {
              // New shipment to track
              previousStates.set(shipment.id, shipment);
              send({
                type: 'shipment_update',
                shipment: {
                  id: shipment.id,
                  shipmentNumber: shipment.shipmentNumber,
                  status: shipment.status,
                  currentLocation: shipment.currentLocation,
                  estimatedArrival: shipment.estimatedArrival?.toISOString(),
                  actualArrival: shipment.actualArrival?.toISOString(),
                  lastUpdate: shipment.lastUpdate?.toISOString(),
                  temperature: shipment.temperature,
                  humidity: shipment.humidity,
                },
              });
            } else {
              // Check for changes
              const hasChanged = 
                previous.status !== shipment.status ||
                previous.currentLocation !== shipment.currentLocation ||
                previous.lastUpdate?.getTime() !== shipment.lastUpdate?.getTime() ||
                previous.temperature?.toString() !== shipment.temperature?.toString() ||
                previous.humidity?.toString() !== shipment.humidity?.toString();

              if (hasChanged) {
                previousStates.set(shipment.id, shipment);
                send({
                  type: 'shipment_update',
                  shipment: {
                    id: shipment.id,
                    shipmentNumber: shipment.shipmentNumber,
                    status: shipment.status,
                    currentLocation: shipment.currentLocation,
                    estimatedArrival: shipment.estimatedArrival?.toISOString(),
                    actualArrival: shipment.actualArrival?.toISOString(),
                    lastUpdate: shipment.lastUpdate?.toISOString(),
                    temperature: shipment.temperature,
                    humidity: shipment.humidity,
                  },
                });
              }
            }
          }

          // Remove shipments that are no longer in the query
          for (const [id] of previousStates) {
            if (!currentShipments.find(s => s.id === id)) {
              previousStates.delete(id);
            }
          }
        } catch (error) {
          console.error('Error polling shipment updates:', error);
          send({ type: 'error', message: 'Error fetching shipment updates' });
        }
      }, 5000);

      // Cleanup on close
      request.signal.addEventListener('abort', () => {
        clearInterval(interval);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
