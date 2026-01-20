"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Ship, CheckCircle2, XCircle, MapPin, Upload } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface Shipment {
  id: string
  shipmentNumber: string
  contractId: string
  contract?: {
    contractNumber: string
    commodity: string
  }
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
}

export default function ShippingCompanyDashboard() {
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [acceptDialogOpen, setAcceptDialogOpen] = useState(false)
  const [vesselDialogOpen, setVesselDialogOpen] = useState(false)
  const [transitDialogOpen, setTransitDialogOpen] = useState(false)
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null)
  const [vesselData, setVesselData] = useState({
    vessel: "",
    containerNumbers: "",
    departureDate: "",
    estimatedArrival: "",
    notes: "",
  })
  const [transitData, setTransitData] = useState({
    status: "",
    currentLocation: "",
    temperature: "",
    humidity: "",
    notes: "",
  })
  const [processing, setProcessing] = useState(false)
  const { toast } = useToast()
  const router = useRouter()
  const { data: session } = useSession()
  const currentUserId = session?.user?.id

  useEffect(() => {
    fetchShipments()
  }, [])

  const fetchShipments = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch("/api/shipments")
      if (!response.ok) {
        throw new Error("Failed to fetch shipments")
      }
      const allShipments = await response.json()

      // Filter shipments assigned to this shipping company or pending assignment
      const companyShipments = allShipments.filter(
        (s: Shipment) =>
          s.shippingCompanyId === currentUserId ||
          (!s.shippingCompanyId && (s.status === "pending" || s.status === "draft"))
      )

      // Fetch contract details
      const enrichedShipments = await Promise.all(
        companyShipments.map(async (shipment: Shipment) => {
          try {
            const contractResponse = await fetch(`/api/contracts/${shipment.contractId}`)
            if (contractResponse.ok) {
              const contract = await contractResponse.json()
              shipment.contract = contract
            }
          } catch (e) {
            // Contract fetch failed, continue without it
          }
          return shipment
        })
      )

      setShipments(enrichedShipments)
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

  const handleAcceptRequest = (shipment: Shipment) => {
    setSelectedShipment(shipment)
    setAcceptDialogOpen(true)
  }

  const handleSubmitAcceptance = async () => {
    if (!selectedShipment) return

    setProcessing(true)
    try {
      const response = await fetch(`/api/shipments/${selectedShipment.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          shippingCompanyId: currentUserId,
          status: "accepted",
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Shipment request accepted successfully",
        })
        setAcceptDialogOpen(false)
        setSelectedShipment(null)
        fetchShipments()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to accept shipment request")
      }
    } catch (error) {
      console.error("Error accepting shipment:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to accept shipment request",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  const handleRejectRequest = async (shipment: Shipment) => {
    if (!confirm("Are you sure you want to reject this shipment request?")) return

    setProcessing(true)
    try {
      const response = await fetch(`/api/shipments/${shipment.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "rejected",
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Shipment request rejected",
        })
        fetchShipments()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to reject shipment request")
      }
    } catch (error) {
      console.error("Error rejecting shipment:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to reject shipment request",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  const handleUploadVesselDetails = (shipment: Shipment) => {
    setSelectedShipment(shipment)
    setVesselData({
      vessel: shipment.vessel || "",
      containerNumbers: shipment.containerNumbers?.join(", ") || "",
      departureDate: shipment.departureDate ? new Date(shipment.departureDate).toISOString().split("T")[0] : "",
      estimatedArrival: shipment.estimatedArrival ? new Date(shipment.estimatedArrival).toISOString().split("T")[0] : "",
      notes: "",
    })
    setVesselDialogOpen(true)
  }

  const handleSubmitVesselDetails = async () => {
    if (!selectedShipment || !vesselData.vessel) {
      toast({
        title: "Validation Error",
        description: "Please fill in vessel name",
        variant: "destructive",
      })
      return
    }

    setProcessing(true)
    try {
      const containerNumbersArray = vesselData.containerNumbers
        .split(",")
        .map((cn) => cn.trim())
        .filter((cn) => cn.length > 0)

      const response = await fetch(`/api/shipments/${selectedShipment.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          vessel: vesselData.vessel,
          containerNumbers: containerNumbersArray.length > 0 ? containerNumbersArray : null,
          departureDate: vesselData.departureDate ? new Date(vesselData.departureDate).toISOString() : null,
          estimatedArrival: vesselData.estimatedArrival ? new Date(vesselData.estimatedArrival).toISOString() : null,
          status: selectedShipment.status === "accepted" ? "loaded" : selectedShipment.status,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Vessel details uploaded successfully",
        })
        setVesselDialogOpen(false)
        setSelectedShipment(null)
        setVesselData({
          vessel: "",
          containerNumbers: "",
          departureDate: "",
          estimatedArrival: "",
          notes: "",
        })
        fetchShipments()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to upload vessel details")
      }
    } catch (error) {
      console.error("Error uploading vessel details:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to upload vessel details",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  const handleUpdateTransitStatus = (shipment: Shipment) => {
    setSelectedShipment(shipment)
    setTransitData({
      status: shipment.status,
      currentLocation: shipment.currentLocation || "",
      temperature: shipment.temperature || "",
      humidity: shipment.humidity || "",
      notes: "",
    })
    setTransitDialogOpen(true)
  }

  const handleSubmitTransitStatus = async () => {
    if (!selectedShipment || !transitData.status || !transitData.currentLocation) {
      toast({
        title: "Validation Error",
        description: "Please fill in status and current location",
        variant: "destructive",
      })
      return
    }

    setProcessing(true)
    try {
      const response = await fetch(`/api/shipments/${selectedShipment.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: transitData.status,
          currentLocation: transitData.currentLocation,
          temperature: transitData.temperature ? parseFloat(transitData.temperature) : null,
          humidity: transitData.humidity ? parseFloat(transitData.humidity) : null,
          lastUpdate: new Date().toISOString(),
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Transit status updated successfully",
        })
        setTransitDialogOpen(false)
        setSelectedShipment(null)
        setTransitData({
          status: "",
          currentLocation: "",
          temperature: "",
          humidity: "",
          notes: "",
        })
        fetchShipments()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to update transit status")
      }
    } catch (error) {
      console.error("Error updating transit status:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update transit status",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  // Calculate statistics
  const pendingRequests = shipments.filter((s) => !s.shippingCompanyId && (s.status === "pending" || s.status === "draft")).length
  const activeShipments = shipments.filter((s) => s.shippingCompanyId === currentUserId && s.status !== "delivered" && s.status !== "rejected").length
  const inTransit = shipments.filter((s) => s.status === "in-transit").length

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={8} />
  }

  if (error) {
    return <ErrorState title="Failed to load shipments" description={error} onRetry={fetchShipments} />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Shipping Company Dashboard</h1>
        <p className="text-slate-600 mt-1">Manage shipment requests and track transit</p>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Pending Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{pendingRequests}</div>
            <p className="text-xs text-slate-500 mt-1">Awaiting acceptance</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Active Shipments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{activeShipments}</div>
            <p className="text-xs text-slate-500 mt-1">In your care</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">In Transit</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{inTransit}</div>
            <p className="text-xs text-slate-500 mt-1">Currently shipping</p>
          </CardContent>
        </Card>
      </div>

      {/* Shipments Table */}
      {shipments.length === 0 ? (
        <EmptyState
          icon={Ship}
          title="No shipments"
          description="Shipment requests will appear here when they are assigned to your company"
        />
      ) : (
        <EnhancedTable
          title="Shipment Requests & Active Shipments"
          columns={[
            {
              header: "Shipment #",
              accessor: "shipmentNumber",
              sortable: true,
            },
            {
              header: "Contract #",
              accessor: "contract",
              render: (v, row) => row.contract?.contractNumber || "N/A",
              sortable: true,
            },
            {
              header: "Commodity",
              accessor: "commodity",
              sortable: true,
            },
            {
              header: "Origin → Destination",
              accessor: "origin",
              render: (v, row) => `${v} → ${row.destination}`,
              sortable: true,
            },
            {
              header: "Vessel",
              accessor: "vessel",
              render: (v) => v || "Not assigned",
              sortable: true,
            },
            {
              header: "Status",
              accessor: "status",
              render: (v) => <StatusBadge status={v || "pending"} />,
              sortable: true,
              filterable: true,
              filterType: "select",
              filterOptions: [
                { label: "Pending", value: "pending" },
                { label: "Accepted", value: "accepted" },
                { label: "Loaded", value: "loaded" },
                { label: "In Transit", value: "in-transit" },
                { label: "Customs Clearance", value: "customs-clearance" },
                { label: "Delivered", value: "delivered" },
              ],
            },
            {
              header: "Current Location",
              accessor: "currentLocation",
              render: (v) => v || "N/A",
              sortable: true,
            },
            {
              header: "Actions",
              accessor: "id",
              render: (v, row) => {
                const isPending = !row.shippingCompanyId && (row.status === "pending" || row.status === "draft")
                const isAssigned = row.shippingCompanyId === currentUserId
                const needsVessel = isAssigned && !row.vessel
                const canUpdateTransit = isAssigned && (row.status === "loaded" || row.status === "in-transit" || row.status === "customs-clearance")

                return (
                  <div className="flex gap-2 flex-wrap">
                    {isPending && (
                      <>
                        <Button
                          variant="success"
                          size="sm"
                          onClick={() => handleAcceptRequest(row)}
                        >
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Accept
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleRejectRequest(row)}
                        >
                          <XCircle className="h-3 w-3 mr-1" />
                          Reject
                        </Button>
                      </>
                    )}
                    {needsVessel && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleUploadVesselDetails(row)}
                      >
                        <Upload className="h-3 w-3 mr-1" />
                        Vessel Details
                      </Button>
                    )}
                    {canUpdateTransit && (
                      <Button
                        variant="info"
                        size="sm"
                        onClick={() => handleUpdateTransitStatus(row)}
                      >
                        <MapPin className="h-3 w-3 mr-1" />
                        Update Transit
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => router.push(`/shipments/${v}`)}
                    >
                      View
                    </Button>
                  </div>
                )
              },
              sortable: false,
            },
          ]}
          data={shipments}
          searchable={true}
          searchPlaceholder="Search shipments..."
          pagination={true}
          pageSize={10}
          exportFilename="shipping-company-shipments"
        />
      )}

      {/* Accept Request Dialog */}
      <Dialog open={acceptDialogOpen} onOpenChange={setAcceptDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Accept Shipment Request</DialogTitle>
            <DialogDescription>
              Accept shipment request {selectedShipment?.shipmentNumber}?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-slate-50 p-4 rounded-lg">
              <p className="text-sm font-medium mb-2">Shipment Details:</p>
              <p className="text-sm text-slate-600">Shipment: {selectedShipment?.shipmentNumber}</p>
              <p className="text-sm text-slate-600">Commodity: {selectedShipment?.commodity}</p>
              <p className="text-sm text-slate-600">Route: {selectedShipment?.origin} → {selectedShipment?.destination}</p>
              <p className="text-sm text-slate-600">Quantity: {selectedShipment?.quantity}</p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAcceptDialogOpen(false)}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitAcceptance}
              disabled={processing}
              variant="success"
            >
              {processing ? "Accepting..." : "Accept Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Vessel Details Dialog */}
      <Dialog open={vesselDialogOpen} onOpenChange={setVesselDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Upload Vessel Details</DialogTitle>
            <DialogDescription>
              Provide vessel and container information for shipment {selectedShipment?.shipmentNumber}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="vessel">Vessel Name *</Label>
              <Input
                id="vessel"
                placeholder="e.g., MV Atlantic Star"
                value={vesselData.vessel}
                onChange={(e) => setVesselData({ ...vesselData, vessel: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="containerNumbers">Container Numbers (comma-separated)</Label>
              <Input
                id="containerNumbers"
                placeholder="e.g., CONT-001, CONT-002, CONT-003"
                value={vesselData.containerNumbers}
                onChange={(e) => setVesselData({ ...vesselData, containerNumbers: e.target.value })}
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="departureDate">Departure Date</Label>
                <Input
                  id="departureDate"
                  type="date"
                  value={vesselData.departureDate}
                  onChange={(e) => setVesselData({ ...vesselData, departureDate: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="estimatedArrival">Estimated Arrival</Label>
                <Input
                  id="estimatedArrival"
                  type="date"
                  value={vesselData.estimatedArrival}
                  onChange={(e) => setVesselData({ ...vesselData, estimatedArrival: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="vessel-notes">Notes</Label>
              <Textarea
                id="vessel-notes"
                placeholder="Additional vessel details..."
                value={vesselData.notes}
                onChange={(e) => setVesselData({ ...vesselData, notes: e.target.value })}
                className="mt-1 min-h-[100px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setVesselDialogOpen(false)}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitVesselDetails}
              disabled={processing || !vesselData.vessel}
            >
              {processing ? "Uploading..." : "Upload Vessel Details"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transit Status Update Dialog */}
      <Dialog open={transitDialogOpen} onOpenChange={setTransitDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Update Transit Status</DialogTitle>
            <DialogDescription>
              Update the current transit status and location for shipment {selectedShipment?.shipmentNumber}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="transit-status">Status *</Label>
              <Select
                value={transitData.status}
                onValueChange={(value) => setTransitData({ ...transitData, status: value })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="loaded">Loaded</SelectItem>
                  <SelectItem value="in-transit">In Transit</SelectItem>
                  <SelectItem value="customs-clearance">Customs Clearance</SelectItem>
                  <SelectItem value="delivered">Delivered</SelectItem>
                  <SelectItem value="delayed">Delayed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="currentLocation">Current Location *</Label>
              <Input
                id="currentLocation"
                placeholder="e.g., Port of Tema, Ghana"
                value={transitData.currentLocation}
                onChange={(e) => setTransitData({ ...transitData, currentLocation: e.target.value })}
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="temperature">Temperature (°C)</Label>
                <Input
                  id="temperature"
                  type="number"
                  step="0.1"
                  placeholder="e.g., 25.5"
                  value={transitData.temperature}
                  onChange={(e) => setTransitData({ ...transitData, temperature: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="humidity">Humidity (%)</Label>
                <Input
                  id="humidity"
                  type="number"
                  step="0.1"
                  placeholder="e.g., 65.0"
                  value={transitData.humidity}
                  onChange={(e) => setTransitData({ ...transitData, humidity: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="transit-notes">Notes</Label>
              <Textarea
                id="transit-notes"
                placeholder="Additional transit information..."
                value={transitData.notes}
                onChange={(e) => setTransitData({ ...transitData, notes: e.target.value })}
                className="mt-1 min-h-[100px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setTransitDialogOpen(false)}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitTransitStatus}
              disabled={processing || !transitData.status || !transitData.currentLocation}
              variant="info"
            >
              {processing ? "Updating..." : "Update Transit Status"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
