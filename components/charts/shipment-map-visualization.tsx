"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MapPin, Ship } from "lucide-react"
import { Badge } from "@/components/ui/badge"

interface ShipmentMapVisualizationProps {
  shipments: Array<{
    id: string
    shipmentNumber: string
    origin: string
    destination: string
    status: string
    currentLocation?: string | null
    estimatedArrival?: string | null
  }>
}

// Simplified map visualization - in a real app, you'd use a proper map library like Leaflet or Google Maps
export function ShipmentMapVisualization({ shipments }: ShipmentMapVisualizationProps) {
  const inTransitShipments = shipments.filter((s) => s.status === "in-transit")

  if (inTransitShipments.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Shipment Tracking Map</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[400px] text-slate-500">
            No shipments in transit
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Active Shipments
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {inTransitShipments.map((shipment) => (
            <div
              key={shipment.id}
              className="border border-slate-200 rounded-lg p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Ship className="h-4 w-4 text-blue-600" />
                  <span className="font-medium">{shipment.shipmentNumber}</span>
                </div>
                <Badge variant="default">{shipment.status}</Badge>
              </div>
              
              <div className="flex items-center gap-4 text-sm">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <MapPin className="h-3 w-3 text-green-600" />
                    <span className="text-slate-600">Origin:</span>
                    <span className="font-medium">{shipment.origin}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3 w-3 text-red-600" />
                    <span className="text-slate-600">Destination:</span>
                    <span className="font-medium">{shipment.destination}</span>
                  </div>
                </div>
              </div>

              {shipment.currentLocation && (
                <div className="bg-blue-50 rounded p-2 text-sm">
                  <span className="text-slate-600">Current Location: </span>
                  <span className="font-medium text-blue-700">{shipment.currentLocation}</span>
                </div>
              )}

              {shipment.estimatedArrival && (
                <div className="text-xs text-slate-500">
                  ETA: {new Date(shipment.estimatedArrival).toLocaleDateString()}
                </div>
              )}

              {/* Visual route representation */}
              <div className="relative h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="absolute h-full bg-blue-600 transition-all"
                  style={{
                    width: shipment.currentLocation ? "60%" : "30%",
                  }}
                />
                <div className="absolute inset-0 flex items-center justify-between px-2">
                  <div className="w-2 h-2 bg-green-600 rounded-full" />
                  <div className="w-2 h-2 bg-red-600 rounded-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
