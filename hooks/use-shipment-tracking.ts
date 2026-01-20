"use client"

import { useEffect, useState, useRef } from "react"
import { useSession } from "next-auth/react"

interface ShipmentUpdate {
  id: string
  shipmentNumber: string
  status: string
  currentLocation: string | null
  estimatedArrival: string | null
  actualArrival: string | null
  lastUpdate: string | null
  temperature: string | null
  humidity: string | null
}

interface UseShipmentTrackingOptions {
  shipmentIds?: string[]
  onUpdate?: (update: ShipmentUpdate) => void
  enabled?: boolean
}

/**
 * Hook for real-time shipment tracking using SSE
 * Falls back to WebSocket if available
 */
export function useShipmentTracking({
  shipmentIds = [],
  onUpdate,
  enabled = true,
}: UseShipmentTrackingOptions = {}) {
  const [updates, setUpdates] = useState<ShipmentUpdate[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const eventSourceRef = useRef<EventSource | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const { data: session } = useSession()

  useEffect(() => {
    if (!enabled) return

    // Try WebSocket first if available
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL
    if (wsUrl) {
      try {
        const ws = new WebSocket(`${wsUrl}?token=${session?.user?.id || ''}&ids=${shipmentIds.join(',')}`)
        
        ws.onopen = () => {
          setIsConnected(true)
          console.log('WebSocket connected for shipment tracking')
        }

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data)
            if (data.type === 'shipment_update' && data.shipment) {
              setUpdates((prev) => {
                const existing = prev.find((u) => u.id === data.shipment.id)
                if (existing) {
                  return prev.map((u) => (u.id === data.shipment.id ? data.shipment : u))
                }
                return [...prev, data.shipment]
              })
              onUpdate?.(data.shipment)
            }
          } catch (error) {
            console.error('Error parsing WebSocket message:', error)
          }
        }

        ws.onerror = (error) => {
          console.error('WebSocket error:', error)
          setIsConnected(false)
        }

        ws.onclose = () => {
          setIsConnected(false)
          console.log('WebSocket disconnected')
        }

        wsRef.current = ws

        return () => {
          ws.close()
        }
      } catch (error) {
        console.error('Failed to connect WebSocket, falling back to SSE:', error)
      }
    }

    // Fallback to SSE
    const idsParam = shipmentIds.length > 0 ? `?ids=${shipmentIds.join(',')}` : ''
    const eventSource = new EventSource(`/api/shipments/tracking/stream${idsParam}`, {
      withCredentials: true,
    })

    eventSource.onopen = () => {
      setIsConnected(true)
      console.log('SSE connected for shipment tracking')
    }

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'shipment_update' && data.shipment) {
          setUpdates((prev) => {
            const existing = prev.find((u) => u.id === data.shipment.id)
            if (existing) {
              return prev.map((u) => (u.id === data.shipment.id ? data.shipment : u))
            }
            return [...prev, data.shipment]
          })
          onUpdate?.(data.shipment)
        } else if (data.type === 'connected') {
          setIsConnected(true)
        }
      } catch (error) {
        console.error('Error parsing SSE message:', error)
      }
    }

    eventSource.onerror = (error) => {
      console.error('SSE error:', error)
      setIsConnected(false)
    }

    eventSourceRef.current = eventSource

    return () => {
      eventSource.close()
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [shipmentIds.join(','), enabled, onUpdate, session?.user?.id])

  return {
    updates,
    isConnected,
  }
}
