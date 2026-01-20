"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { MapPin, Package, Wifi, WifiOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ShipmentMapVisualization } from "@/components/charts/shipment-map-visualization"
import { useShipmentTracking } from "@/hooks/use-shipment-tracking"

interface Shipment {
  id: string
  shipmentNumber: string
  contractId: string
  vessel?: string | null
  quantity: string
  commodity: string
  origin: string
  destination: string
  departureDate?: string | null
  estimatedArrival?: string | null
  actualArrival?: string | null
  status: string
  currentLocation?: string | null
  containerNumbers?: string[] | null
  temperature?: string | null
  humidity?: string | null
  trackingUrl?: string | null
  lastUpdate?: string | null
}

export default function LogisticsTrackingPage() {
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()
  const router = useRouter()

  // Real-time tracking
  const { isConnected } = useShipmentTracking({
    shipmentIds: shipments.map((s) => s.id),
    onUpdate: (update) => {
      // Update specific shipment in the list
      setShipments((prev) =>
        prev.map((s) =>
          s.id === update.id
            ? {
                ...s,
                status: update.status,
                currentLocation: update.currentLocation || null,
                estimatedArrival: update.estimatedArrival || null,
                actualArrival: update.actualArrival || null,
                lastUpdate: update.lastUpdate || null,
                temperature: update.temperature || null,
                humidity: update.humidity || null,
              }
            : s
        )
      )
    },
    enabled: shipments.length > 0,
  })

  const fetchShipments = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch("/api/shipments")
      if (response.ok) {
        const data = await response.json()
        setShipments(data)
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || "Failed to load shipments")
        toast({
          title: "Error",
          description: errorData.error || "Failed to load shipments",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching shipments:", error)
      setError("Failed to load shipments")
      toast({
        title: "Error",
        description: "Failed to load shipments",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchShipments()
  }, [])

  // Fallback to polling if real-time connection fails
  useEffect(() => {
    if (!isConnected && shipments.length > 0) {
      const interval = setInterval(() => {
        fetchShipments()
      }, 30000)
      return () => clearInterval(interval)
    }
  }, [isConnected, shipments.length])

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={8} />
  }

  if (error) {
    return <ErrorState title="Failed to load shipments" description={error} onRetry={fetchShipments} />
  }

  // Filter for in-transit shipments (primary focus for tracking)
  const inTransitShipments = shipments.filter((s) => s.status === "in-transit")
  const allShipments = shipments

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Container & Shipment Tracking</h1>
          <p className="text-slate-600 mt-1">Real-time tracking of shipments and containers</p>
        </div>
        <Badge variant={isConnected ? "default" : "secondary"} className="flex items-center gap-2">
          {isConnected ? (
            <>
              <Wifi className="h-4 w-4" />
              Live Tracking
            </>
          ) : (
            <>
              <WifiOff className="h-4 w-4" />
              Polling Mode
            </>
          )}
        </Badge>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Shipments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{allShipments.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">In Transit</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{inTransitShipments.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Delivered</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {allShipments.filter((s) => s.status === "delivered").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {allShipments.filter((s) => s.status === "pending").length}
            </div>
          </CardContent>
        </Card>
      </div>

      {allShipments.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No shipments found"
          description="No shipments to track at this time"
        />
      ) : (
        <>
          {/* Map Visualization */}
          <ShipmentMapVisualization shipments={allShipments} />
          
          {/* Shipments Table */}
        <EnhancedTable
          columns={[
            {
              header: "Shipment #",
              accessor: "shipmentNumber",
              sortable: true,
              render: (v, row) => (
                <Button
                  variant="link"
                  className="p-0 h-auto font-medium"
                  onClick={() => router.push(`/shipments/${row.id}`)}
                >
                  {v}
                </Button>
              ),
            },
            {
              header: "Vessel",
              accessor: "vessel",
              render: (v) => v || "N/A",
              sortable: true,
            },
            {
              header: "Commodity",
              accessor: "commodity",
              sortable: true,
              filterable: true,
            },
            {
              header: "Origin → Destination",
              accessor: "origin",
              render: (v, row) => (
                <div className="flex items-center gap-2">
                  <span className="text-sm">{v}</span>
                  <span className="text-slate-400">→</span>
                  <span className="text-sm">{row.destination}</span>
                </div>
              ),
            },
            {
              header: "Current Location",
              accessor: "currentLocation",
              render: (v) => (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-500" />
                  <span>{v || "N/A"}</span>
                </div>
              ),
            },
            {
              header: "Status",
              accessor: "status",
              render: (v) => <StatusBadge status={v} />,
              sortable: true,
              filterable: true,
              filterType: "select",
              filterOptions: [
                { label: "Pending", value: "pending" },
                { label: "Loaded", value: "loaded" },
                { label: "In Transit", value: "in-transit" },
                { label: "Customs", value: "customs-clearance" },
                { label: "Delivered", value: "delivered" },
                { label: "Delayed", value: "delayed" },
              ],
            },
            {
              header: "ETA",
              accessor: "estimatedArrival",
              render: (v) => (v ? new Date(v).toLocaleDateString() : "N/A"),
              sortable: true,
            },
            {
              header: "Last Update",
              accessor: "lastUpdate",
              render: (v) => (v ? new Date(v).toLocaleString() : "N/A"),
              sortable: true,
            },
            {
              header: "Actions",
              accessor: "id",
              render: (v) => (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/shipments/${v}`)}
                >
                  View Details
                </Button>
              ),
              sortable: false,
            },
          ]}
          data={allShipments}
          searchable={true}
          searchPlaceholder="Search shipments..."
          pagination={true}
          pageSize={10}
          onRowClick={(row) => router.push(`/shipments/${row.id}`)}
          exportFilename="shipment-tracking"
        />
        </>
      )}
    </div>
  )
}
