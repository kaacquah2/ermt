/**
 * WebSocket Server for Real-time Shipment Tracking
 * 
 * This is a standalone WebSocket server that can be run separately from Next.js
 * To use this, you'll need to:
 * 1. Install: npm install ws @types/ws
 * 2. Run: node server/websocket-server.js (or use tsx/ts-node)
 * 3. Configure the port in your environment variables
 * 
 * Alternatively, you can use the SSE endpoint at /api/shipments/tracking/stream
 * which works directly with Next.js without a separate server.
 */

import { WebSocketServer, WebSocket } from 'ws';
import { db } from '../lib/proxy';
import { shipments } from '../lib/db/schema';
import { eq, inArray } from 'drizzle-orm';

interface ClientConnection {
  ws: WebSocket;
  userId: string;
  shipmentIds: string[];
}

const PORT = parseInt(process.env.WS_PORT || '8080', 10);
const wss = new WebSocketServer({ port: PORT });

const clients = new Map<WebSocket, ClientConnection>();
const shipmentStates = new Map<string, any>();

console.log(`WebSocket server started on port ${PORT}`);

// Handle new connections
wss.on('connection', (ws: WebSocket, req) => {
  console.log('New WebSocket connection');

  // Parse authentication from query string or headers
  const url = new URL(req.url || '', `http://${req.headers.host}`);
  const token = url.searchParams.get('token');
  const userId = url.searchParams.get('userId') || 'anonymous';
  const shipmentIds = url.searchParams.get('ids')?.split(',').filter(Boolean) || [];

  // In production, verify the token here
  // const user = await verifyToken(token);
  // if (!user) {
  //   ws.close(1008, 'Unauthorized');
  //   return;
  // }

  const connection: ClientConnection = {
    ws,
    userId,
    shipmentIds,
  };

  clients.set(ws, connection);

  // Send welcome message
  ws.send(JSON.stringify({
    type: 'connected',
    message: 'Connected to shipment tracking',
    userId,
  }));

  // Handle messages from client
  ws.on('message', async (message: string) => {
    try {
      const data = JSON.parse(message.toString());
      
      if (data.type === 'subscribe') {
        // Update subscription
        connection.shipmentIds = data.shipmentIds || [];
        ws.send(JSON.stringify({
          type: 'subscribed',
          shipmentIds: connection.shipmentIds,
        }));
      } else if (data.type === 'ping') {
        // Heartbeat
        ws.send(JSON.stringify({ type: 'pong' }));
      }
    } catch (error) {
      console.error('Error handling message:', error);
    }
  });

  // Handle disconnection
  ws.on('close', () => {
    console.log('WebSocket connection closed');
    clients.delete(ws);
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
    clients.delete(ws);
  });
});

// Poll database for shipment updates
setInterval(async () => {
  try {
    // Get all unique shipment IDs that clients are tracking
    const allTrackedIds = new Set<string>();
    clients.forEach((client) => {
      client.shipmentIds.forEach((id) => allTrackedIds.add(id));
    });

    if (allTrackedIds.size === 0) {
      // If no specific IDs, track all in-transit shipments
      const inTransitShipments = await db
        .select()
        .from(shipments)
        .where(eq(shipments.status, 'in-transit'));

      inTransitShipments.forEach((shipment) => {
        allTrackedIds.add(shipment.id);
      });
    }

    if (allTrackedIds.size === 0) return;

    // Fetch current shipment states
    const currentShipments = await db
      .select()
      .from(shipments)
      .where(inArray(shipments.id, Array.from(allTrackedIds)));

    // Check for changes and broadcast updates
    for (const shipment of currentShipments) {
      const previous = shipmentStates.get(shipment.id);
      
      const hasChanged = !previous ||
        previous.status !== shipment.status ||
        previous.currentLocation !== shipment.currentLocation ||
        previous.lastUpdate?.getTime() !== shipment.lastUpdate?.getTime();

      if (hasChanged) {
        shipmentStates.set(shipment.id, shipment);

        const update = {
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
            origin: shipment.origin,
            destination: shipment.destination,
          },
        };

        // Broadcast to all clients tracking this shipment
        clients.forEach((client) => {
          if (
            client.ws.readyState === WebSocket.OPEN &&
            (client.shipmentIds.length === 0 || client.shipmentIds.includes(shipment.id))
          ) {
            client.ws.send(JSON.stringify(update));
          }
        });
      }
    }
  } catch (error) {
    console.error('Error polling shipments:', error);
  }
}, 5000); // Poll every 5 seconds

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down WebSocket server...');
  wss.close(() => {
    console.log('WebSocket server closed');
    process.exit(0);
  });
});

export { wss };
