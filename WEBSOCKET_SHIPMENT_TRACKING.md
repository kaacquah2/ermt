# WebSocket Shipment Tracking Implementation

## Overview

Real-time shipment tracking has been implemented using both Server-Sent Events (SSE) and WebSocket support. SSE is the default implementation that works directly with Next.js, while WebSocket requires a separate server.

## Implementation Options

### Option 1: Server-Sent Events (SSE) - Recommended ✅

**Status:** ✅ Fully Implemented

**Files:**
- `app/api/shipments/tracking/stream/route.ts` - SSE endpoint
- `hooks/use-shipment-tracking.ts` - React hook for tracking
- `app/logistics/tracking/page.tsx` - Updated with real-time tracking

**Features:**
- Real-time shipment updates via SSE
- Automatic change detection
- Polls database every 5 seconds
- Falls back gracefully if connection fails
- Works directly with Next.js API routes

**Usage:**
The tracking page automatically uses SSE when shipments are loaded. No additional configuration needed.

### Option 2: WebSocket Server - Advanced

**Status:** ✅ Code Provided (Requires Setup)

**Files:**
- `server/websocket-server.ts` - Standalone WebSocket server

**Setup Required:**
1. Install dependencies:
   ```bash
   npm install ws @types/ws
   ```

2. Add to `package.json` scripts:
   ```json
   {
     "scripts": {
       "ws:server": "tsx server/websocket-server.ts"
     }
   }
   ```

3. Set environment variable:
   ```env
   WS_PORT=8080
   NEXT_PUBLIC_WS_URL=ws://localhost:8080
   ```

4. Run WebSocket server:
   ```bash
   npm run ws:server
   ```

5. The hook will automatically use WebSocket if `NEXT_PUBLIC_WS_URL` is set, otherwise falls back to SSE.

## How It Works

### SSE Implementation (Current)

1. Client connects to `/api/shipments/tracking/stream`
2. Server polls database every 5 seconds
3. Detects changes in shipment status, location, temperature, etc.
4. Sends updates to connected clients
5. Client receives updates and updates UI in real-time

### WebSocket Implementation (Optional)

1. Standalone WebSocket server runs on separate port
2. Clients connect with authentication token
3. Server maintains connection pool
4. Broadcasts updates to all subscribed clients
5. Supports subscription to specific shipments

## Features

### Real-time Updates
- Shipment status changes
- Location updates
- Temperature and humidity monitoring
- Estimated/actual arrival times
- Last update timestamps

### Connection Status
- Visual indicator (Live Tracking / Polling Mode)
- Automatic reconnection
- Graceful fallback to polling

### Performance
- Only tracks changed shipments
- Efficient change detection
- Minimal database queries
- Optimized for multiple clients

## API Endpoints

### SSE Endpoint
```
GET /api/shipments/tracking/stream?ids=id1,id2,id3
```

**Query Parameters:**
- `ids` (optional): Comma-separated list of shipment IDs to track. If not provided, tracks all in-transit shipments.

**Response Format:**
```json
{
  "type": "shipment_update",
  "shipment": {
    "id": "shipment-id",
    "shipmentNumber": "SHIP-001",
    "status": "in-transit",
    "currentLocation": "Atlantic Ocean",
    "estimatedArrival": "2024-01-15T10:00:00Z",
    "lastUpdate": "2024-01-10T14:30:00Z",
    "temperature": "25.5",
    "humidity": "60.0"
  }
}
```

## React Hook Usage

```typescript
import { useShipmentTracking } from "@/hooks/use-shipment-tracking"

function MyComponent() {
  const { updates, isConnected } = useShipmentTracking({
    shipmentIds: ["id1", "id2"], // Optional: specific shipments
    onUpdate: (update) => {
      console.log("Shipment updated:", update)
      // Handle update
    },
    enabled: true, // Enable/disable tracking
  })

  return (
    <div>
      {isConnected ? "Live" : "Polling"}
      {updates.map(update => (
        <div key={update.id}>{update.shipmentNumber}</div>
      ))}
    </div>
  )
}
```

## Integration

The tracking page (`/logistics/tracking`) automatically uses real-time tracking:
- Shows connection status badge
- Updates shipments in real-time
- Falls back to polling if connection fails
- No manual refresh needed

## Production Considerations

1. **WebSocket Server:**
   - Run as separate service or use managed WebSocket service (Pusher, Ably, etc.)
   - Add authentication/authorization
   - Implement rate limiting
   - Add monitoring and logging

2. **SSE Implementation:**
   - Works well for most use cases
   - No additional infrastructure needed
   - Consider connection limits
   - Add rate limiting if needed

3. **Database:**
   - Index `status` and `lastUpdate` fields for performance
   - Consider using database triggers for change detection
   - Implement caching for frequently accessed shipments

4. **Scalability:**
   - For high traffic, consider Redis pub/sub
   - Use message queue for updates
   - Implement horizontal scaling

## Testing

1. **Test SSE Connection:**
   - Open tracking page
   - Check for "Live Tracking" badge
   - Update a shipment status in database
   - Verify UI updates within 5 seconds

2. **Test WebSocket (if configured):**
   - Start WebSocket server
   - Set `NEXT_PUBLIC_WS_URL` environment variable
   - Verify connection in browser console
   - Test updates

## Troubleshooting

**Connection not working:**
- Check browser console for errors
- Verify API endpoint is accessible
- Check authentication
- Verify shipment IDs are valid

**Updates not appearing:**
- Check database for actual changes
- Verify `lastUpdate` field is being updated
- Check network tab for SSE messages
- Verify hook is enabled

**Performance issues:**
- Reduce polling interval if needed
- Filter to specific shipments
- Optimize database queries
- Consider WebSocket for better performance
