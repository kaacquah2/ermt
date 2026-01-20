"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { StatusBadge } from "@/components/status-badge"
import { DocumentList } from "@/components/document-list"
import { DocumentUploadDialog } from "@/components/document-upload-dialog"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { RefreshButton } from "@/components/action-buttons"

interface Shipment {
  id: string
  shipmentNumber: string
  contractId: string
  vessel?: string | null
  quantity: string
  commodity: string
  origin: string
  destination: string
  estimatedArrival?: string | null
  status: string
  currentLocation?: string | null
  temperature?: string | null
  humidity?: string | null
  lastUpdate?: string | null
}

function ShipmentCard({ shipment, onDelete }: { shipment: Shipment; onDelete: (id: string) => void }) {
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const router = useRouter()

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-6">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="font-semibold text-slate-900">{shipment.shipmentNumber}</h3>
          <p className="text-xs text-slate-500">Contract: {shipment.contractId.slice(0, 8)}...</p>
        </div>
        <StatusBadge status={shipment.status} />
      </div>

      <div className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-slate-600">Vessel</p>
            <p className="font-medium text-slate-900">{shipment.vessel || "N/A"}</p>
          </div>
          <div>
            <p className="text-slate-600">Quantity</p>
            <p className="font-medium text-slate-900">{shipment.quantity} {shipment.commodity}</p>
          </div>
          <div>
            <p className="text-slate-600">Current Location</p>
            <p className="font-medium text-slate-900">{shipment.currentLocation || "N/A"}</p>
          </div>
          <div>
            <p className="text-slate-600">ETA</p>
            <p className="font-medium text-slate-900">
              {shipment.estimatedArrival ? new Date(shipment.estimatedArrival).toLocaleDateString() : "N/A"}
            </p>
          </div>
          {shipment.temperature && (
            <div>
              <p className="text-slate-600">Temperature</p>
              <p className="font-medium text-slate-900">{shipment.temperature}°C</p>
            </div>
          )}
          {shipment.humidity && (
            <div>
              <p className="text-slate-600">Humidity</p>
              <p className="font-medium text-slate-900">{shipment.humidity}%</p>
            </div>
          )}
        </div>
        <div className="pt-4 border-t border-slate-200">
          {shipment.lastUpdate && (
            <p className="text-xs text-slate-500 mb-2">
              Last Updated: {new Date(shipment.lastUpdate).toLocaleString()}
            </p>
          )}
          <div className="flex gap-2 mb-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/shipments/${shipment.id}`)}
            >
              View Details
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/shipments/${shipment.id}/edit`)}
            >
              Edit
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => onDelete(shipment.id)}
            >
              Delete
            </Button>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900 mb-2">Documents</h4>
            <DocumentList
              shipmentId={shipment.id}
              showUpload={true}
              onUploadClick={() => setUploadDialogOpen(true)}
            />
            <DocumentUploadDialog
              open={uploadDialogOpen}
              onOpenChange={setUploadDialogOpen}
              shipmentId={shipment.id}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ShipmentsPage() {
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()
  const router = useRouter()

  const fetchShipments = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/shipments")
      if (response.ok) {
        const data = await response.json()
        setShipments(data)
      } else {
        toast({
          title: "Error",
          description: "Failed to load shipments",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching shipments:", error)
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

  // Auto-refresh every 30 seconds for real-time tracking
  useEffect(() => {
    const interval = setInterval(() => {
      fetchShipments()
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  const handleDelete = async (shipmentId: string) => {
    if (!confirm("Are you sure you want to delete this shipment?")) return

    // Optimistic update - remove from UI immediately
    const shipmentToDelete = shipments.find((s) => s.id === shipmentId)
    setShipments((prev) => prev.filter((s) => s.id !== shipmentId))

    try {
      const response = await fetch(`/api/shipments/${shipmentId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Shipment deleted successfully",
        })
        // Refetch to ensure consistency
        fetchShipments()
      } else {
        // Rollback on error
        if (shipmentToDelete) {
          setShipments((prev) => [...prev, shipmentToDelete].sort((a, b) => 
            a.shipmentNumber.localeCompare(b.shipmentNumber)
          ))
        }
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to delete shipment",
          variant: "destructive",
        })
      }
    } catch (error) {
      // Rollback on error
      if (shipmentToDelete) {
        setShipments((prev) => [...prev, shipmentToDelete].sort((a, b) => 
          a.shipmentNumber.localeCompare(b.shipmentNumber)
        ))
      }
      console.error("Error deleting shipment:", error)
      toast({
        title: "Error",
        description: "Failed to delete shipment. Please try again.",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Shipments & Logistics</h1>
            <p className="text-slate-600 mt-1">Track shipments in real-time</p>
          </div>
        </div>
        <div className="p-6 text-center text-slate-600">Loading shipments...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Shipments & Logistics</h1>
          <p className="text-slate-600 mt-1">Track shipments in real-time</p>
        </div>
        <div className="flex gap-2">
          <RefreshButton onRefresh={fetchShipments} loading={loading} />
          <Button onClick={() => router.push("/shipments/new")}>
            + Create Shipment
          </Button>
        </div>
      </div>

      {shipments.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">No shipments found</p>
          <Button onClick={() => router.push("/shipments/new")}>
            Create Your First Shipment
          </Button>
        </div>
      ) : (
        <>
          <EnhancedTable
            columns={[
              { header: "Shipment #", accessor: "shipmentNumber", sortable: true },
              { header: "Commodity", accessor: "commodity", sortable: true, filterable: true },
              { header: "Vessel", accessor: "vessel", render: (v) => v || "N/A", sortable: true },
              {
                header: "Origin → Destination",
                accessor: "origin",
                render: (v, row) => `${v} → ${row.destination}`,
                sortable: true,
              },
              {
                header: "ETA",
                accessor: "estimatedArrival",
                render: (v) => (v ? new Date(v).toLocaleDateString() : "N/A"),
                sortable: true,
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
                  { label: "Customs Clearance", value: "customs-clearance" },
                  { label: "Delivered", value: "delivered" },
                  { label: "Delayed", value: "delayed" },
                ],
              },
              {
                header: "Actions",
                accessor: "id",
                sortable: false,
                render: (id) => (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        router.push(`/shipments/${id}`)
                      }}
                    >
                      View
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        router.push(`/shipments/${id}/edit`)
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDelete(id)
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                ),
              },
            ]}
            data={shipments}
            searchable={true}
            searchPlaceholder="Search shipments..."
            pagination={true}
            pageSize={10}
            onRowClick={(row) => router.push(`/shipments/${row.id}`)}
          />

          {/* Detailed Shipment Info */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {shipments.map((shipment) => (
              <ShipmentCard key={shipment.id} shipment={shipment} onDelete={handleDelete} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
