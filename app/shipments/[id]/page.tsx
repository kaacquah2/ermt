"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { StatusBadge } from "@/components/status-badge"
import { DocumentList } from "@/components/document-list"
import { DocumentUploadDialog } from "@/components/document-upload-dialog"
import { VesselAssignmentDialog } from "@/components/shipments/vessel-assignment-dialog"
import { ContainerAssignmentDialog } from "@/components/shipments/container-assignment-dialog"
import { DeliveryConfirmationDialog } from "@/components/shipments/delivery-confirmation-dialog"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Ship, Package, CheckCircle2 } from "lucide-react"

interface Shipment {
  id: string
  shipmentNumber: string
  contractId: string
  vessel?: string | null
  containerNumbers?: string[] | null
  quantity: string
  commodity: string
  origin: string
  destination: string
  departureDate?: string | null
  estimatedArrival?: string | null
  actualArrival?: string | null
  status: string
  currentLocation?: string | null
  temperature?: string | null
  humidity?: string | null
  shippingCompanyId?: string | null
  trackingUrl?: string | null
  lastUpdate?: string | null
  createdAt: string
  updatedAt: string
}

export default function ShipmentDetailPage() {
  const params = useParams()
  const router = useRouter()
  const shipmentId = params.id as string
  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [vesselDialogOpen, setVesselDialogOpen] = useState(false)
  const [containerDialogOpen, setContainerDialogOpen] = useState(false)
  const [deliveryDialogOpen, setDeliveryDialogOpen] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    const fetchShipment = async () => {
      try {
        setLoading(true)
        const response = await fetch(`/api/shipments/${shipmentId}`)
        if (response.ok) {
          const data = await response.json()
          setShipment(data)
        } else {
          toast({
            title: "Error",
            description: "Failed to load shipment",
            variant: "destructive",
          })
        }
      } catch (error) {
        console.error("Error fetching shipment:", error)
        toast({
          title: "Error",
          description: "Failed to load shipment",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    if (shipmentId) {
      fetchShipment()
    }
  }, [shipmentId, toast])

  const refreshShipment = async () => {
    try {
      const response = await fetch(`/api/shipments/${shipmentId}`)
      if (response.ok) {
        const data = await response.json()
        setShipment(data)
      }
    } catch (error) {
      console.error("Error refreshing shipment:", error)
    }
  }

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this shipment?")) return

    try {
      const response = await fetch(`/api/shipments/${shipmentId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Shipment deleted successfully",
        })
        router.push("/shipments")
      } else {
        toast({
          title: "Error",
          description: "Failed to delete shipment",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error deleting shipment:", error)
      toast({
        title: "Error",
        description: "Failed to delete shipment",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="p-6 text-center text-slate-600">Loading shipment...</div>
      </div>
    )
  }

  if (!shipment) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">Shipment not found</p>
          <Button onClick={() => router.push("/shipments")}>
            Back to Shipments
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <Button variant="outline" onClick={() => router.push("/shipments")}>
            ← Back
          </Button>
          <h1 className="text-3xl font-bold text-slate-900 mt-4">{shipment.shipmentNumber}</h1>
          <p className="text-slate-600 mt-1">Shipment Details</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => router.push(`/shipments/${shipmentId}/edit`)}>
            Edit
          </Button>
          <Button variant="destructive" onClick={handleDelete}>
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Details */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Shipment Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-600">Status</p>
                  <StatusBadge status={shipment.status} />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Commodity</p>
                  <p className="font-medium">{shipment.commodity}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Quantity</p>
                  <p className="font-medium">{shipment.quantity}</p>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-600">Vessel</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setVesselDialogOpen(true)}
                      className="h-6 px-2 text-xs"
                    >
                      <Ship className="h-3 w-3 mr-1" />
                      {shipment.vessel ? "Change" : "Assign"}
                    </Button>
                  </div>
                  <p className="font-medium">{shipment.vessel || "Not assigned"}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Origin</p>
                  <p className="font-medium">{shipment.origin}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Destination</p>
                  <p className="font-medium">{shipment.destination}</p>
                </div>
                {shipment.departureDate && (
                  <div>
                    <p className="text-sm text-slate-600">Departure Date</p>
                    <p className="font-medium">
                      {new Date(shipment.departureDate).toLocaleDateString()}
                    </p>
                  </div>
                )}
                {shipment.estimatedArrival && (
                  <div>
                    <p className="text-sm text-slate-600">Estimated Arrival</p>
                    <p className="font-medium">
                      {new Date(shipment.estimatedArrival).toLocaleDateString()}
                    </p>
                  </div>
                )}
                {shipment.actualArrival && (
                  <div>
                    <p className="text-sm text-slate-600">Actual Arrival</p>
                    <p className="font-medium">
                      {new Date(shipment.actualArrival).toLocaleDateString()}
                    </p>
                  </div>
                )}
                {shipment.currentLocation && (
                  <div>
                    <p className="text-sm text-slate-600">Current Location</p>
                    <p className="font-medium">{shipment.currentLocation}</p>
                  </div>
                )}
                {shipment.temperature && (
                  <div>
                    <p className="text-sm text-slate-600">Temperature</p>
                    <p className="font-medium">{shipment.temperature}°C</p>
                  </div>
                )}
                {shipment.humidity && (
                  <div>
                    <p className="text-sm text-slate-600">Humidity</p>
                    <p className="font-medium">{shipment.humidity}%</p>
                  </div>
                )}
                {shipment.trackingUrl && (
                  <div className="col-span-2">
                    <p className="text-sm text-slate-600">Tracking URL</p>
                    <a
                      href={shipment.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      {shipment.trackingUrl}
                    </a>
                  </div>
                )}
              </div>
              <div className="pt-4 border-t">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-slate-600">Container Numbers</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setContainerDialogOpen(true)}
                    className="h-6 px-2 text-xs"
                  >
                    <Package className="h-3 w-3 mr-1" />
                    {shipment.containerNumbers && shipment.containerNumbers.length > 0
                      ? "Manage"
                      : "Assign"}
                  </Button>
                </div>
                {shipment.containerNumbers && shipment.containerNumbers.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {shipment.containerNumbers.map((container, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 bg-slate-100 text-slate-900 text-sm rounded"
                      >
                        {container}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 italic">No containers assigned</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Documents */}
          <Card>
            <CardHeader>
              <CardTitle>Documents</CardTitle>
            </CardHeader>
            <CardContent>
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
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Logistics Actions */}
          {shipment.status !== "delivered" && (
            <Card>
              <CardHeader>
                <CardTitle>Logistics Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => setVesselDialogOpen(true)}
                >
                  <Ship className="h-4 w-4 mr-2" />
                  {shipment.vessel ? "Change Vessel" : "Assign Vessel"}
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => setContainerDialogOpen(true)}
                >
                  <Package className="h-4 w-4 mr-2" />
                  {shipment.containerNumbers && shipment.containerNumbers.length > 0
                    ? "Manage Containers"
                    : "Assign Containers"}
                </Button>
                {shipment.status !== "delivered" && (
                  <Button
                    variant="success"
                    className="w-full justify-start"
                    onClick={() => setDeliveryDialogOpen(true)}
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Confirm Delivery
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Contract</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-600 mb-2">Contract ID</p>
              <Button
                variant="link"
                className="p-0 h-auto"
                onClick={() => router.push(`/contracts/${shipment.contractId}`)}
              >
                {shipment.contractId}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>
                <p className="text-slate-600">Created</p>
                <p className="font-medium">
                  {new Date(shipment.createdAt).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-slate-600">Last Updated</p>
                <p className="font-medium">
                  {shipment.lastUpdate
                    ? new Date(shipment.lastUpdate).toLocaleString()
                    : new Date(shipment.updatedAt).toLocaleString()}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dialogs */}
      <VesselAssignmentDialog
        open={vesselDialogOpen}
        onOpenChange={setVesselDialogOpen}
        shipmentId={shipmentId}
        currentVessel={shipment.vessel}
        onAssign={(vessel) => {
          refreshShipment()
        }}
      />
      <ContainerAssignmentDialog
        open={containerDialogOpen}
        onOpenChange={setContainerDialogOpen}
        shipmentId={shipmentId}
        currentContainers={shipment.containerNumbers}
        onAssign={(containers) => {
          refreshShipment()
        }}
      />
      <DeliveryConfirmationDialog
        open={deliveryDialogOpen}
        onOpenChange={setDeliveryDialogOpen}
        shipmentId={shipmentId}
        shipmentNumber={shipment.shipmentNumber}
        onConfirm={() => {
          refreshShipment()
        }}
      />
    </div>
  )
}
