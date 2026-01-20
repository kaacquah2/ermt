"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { VesselAssignmentDialog } from "@/components/shipments/vessel-assignment-dialog"
import { ContainerAssignmentDialog } from "@/components/shipments/container-assignment-dialog"
import { Ship, Package } from "lucide-react"

const shipmentSchema = z.object({
  vessel: z.string().optional(),
  quantity: z.string().min(1, "Quantity is required"),
  commodity: z.string().min(1, "Commodity is required"),
  origin: z.string().min(1, "Origin is required"),
  destination: z.string().min(1, "Destination is required"),
  departureDate: z.string().optional(),
  estimatedArrival: z.string().optional(),
  status: z.string().default("pending"),
  currentLocation: z.string().optional(),
  temperature: z.string().optional(),
  humidity: z.string().optional(),
  trackingUrl: z.string().optional(),
})

type ShipmentFormValues = z.infer<typeof shipmentSchema>

export default function EditShipmentPage() {
  const params = useParams()
  const router = useRouter()
  const shipmentId = params.id as string
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [vesselDialogOpen, setVesselDialogOpen] = useState(false)
  const [containerDialogOpen, setContainerDialogOpen] = useState(false)
  const [shipmentData, setShipmentData] = useState<any>(null)

  const form = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema),
  })

  useEffect(() => {
    const fetchShipment = async () => {
      try {
        const response = await fetch(`/api/shipments/${shipmentId}`)
        if (response.ok) {
          const shipment = await response.json()
          setShipmentData(shipment)
          form.reset({
            vessel: shipment.vessel || "",
            quantity: shipment.quantity,
            commodity: shipment.commodity,
            origin: shipment.origin,
            destination: shipment.destination,
            departureDate: shipment.departureDate ? shipment.departureDate.split("T")[0] : "",
            estimatedArrival: shipment.estimatedArrival
              ? shipment.estimatedArrival.split("T")[0]
              : "",
            status: shipment.status,
            currentLocation: shipment.currentLocation || "",
            temperature: shipment.temperature || "",
            humidity: shipment.humidity || "",
            trackingUrl: shipment.trackingUrl || "",
          })
        }
      } catch (error) {
        console.error("Error fetching shipment:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchShipment()
  }, [shipmentId, form])

  const onSubmit = async (data: ShipmentFormValues) => {
    try {
      const response = await fetch(`/api/shipments/${shipmentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...data,
          departureDate: data.departureDate || null,
          estimatedArrival: data.estimatedArrival || null,
          temperature: data.temperature ? Number(data.temperature) : null,
          humidity: data.humidity ? Number(data.humidity) : null,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Shipment updated successfully",
        })
        router.push(`/shipments/${shipmentId}`)
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to update shipment",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error updating shipment:", error)
      toast({
        title: "Error",
        description: "Failed to update shipment",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return <div className="p-6 text-center text-slate-600">Loading...</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <Button variant="outline" onClick={() => router.push(`/shipments/${shipmentId}`)}>
          ← Back
        </Button>
        <h1 className="text-3xl font-bold text-slate-900 mt-4">Edit Shipment</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Shipment Details</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="vessel"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel>Vessel</FormLabel>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setVesselDialogOpen(true)}
                          className="h-7 px-2 text-xs"
                        >
                          <Ship className="h-3 w-3 mr-1" />
                          {field.value ? "Change" : "Assign"}
                        </Button>
                      </div>
                      <FormControl>
                        <Input {...field} placeholder="Or enter manually" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="commodity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Commodity *</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantity *</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="origin"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Origin *</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="destination"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Destination *</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="departureDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Departure Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="estimatedArrival"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estimated Arrival</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="loaded">Loaded</SelectItem>
                          <SelectItem value="in-transit">In Transit</SelectItem>
                          <SelectItem value="customs-clearance">Customs Clearance</SelectItem>
                          <SelectItem value="delivered">Delivered</SelectItem>
                          <SelectItem value="delayed">Delayed</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="currentLocation"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Current Location</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="temperature"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Temperature (°C)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="humidity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Humidity (%)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="trackingUrl"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Tracking URL</FormLabel>
                      <FormControl>
                        <Input type="url" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Container Management Section */}
              <div className="pt-4 border-t">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-medium">Container Numbers</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Manage container assignments for this shipment
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setContainerDialogOpen(true)}
                  >
                    <Package className="h-4 w-4 mr-2" />
                    {shipmentData?.containerNumbers && shipmentData.containerNumbers.length > 0
                      ? "Manage Containers"
                      : "Assign Containers"}
                  </Button>
                </div>
                {shipmentData?.containerNumbers && shipmentData.containerNumbers.length > 0 ? (
                  <div className="flex flex-wrap gap-2 p-3 bg-slate-50 rounded-md">
                    {shipmentData.containerNumbers.map((container: string, idx: number) => (
                      <span
                        key={idx}
                        className="px-2 py-1 bg-white text-slate-900 text-sm rounded border"
                      >
                        {container}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 italic p-3 bg-slate-50 rounded-md">
                    No containers assigned. Click "Assign Containers" to add container numbers.
                  </p>
                )}
              </div>

              <div className="flex gap-4">
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Updating..." : "Update Shipment"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push(`/shipments/${shipmentId}`)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Dialogs */}
      <VesselAssignmentDialog
        open={vesselDialogOpen}
        onOpenChange={setVesselDialogOpen}
        shipmentId={shipmentId}
        currentVessel={shipmentData?.vessel}
        onAssign={(vessel) => {
          form.setValue("vessel", vessel)
          // Refresh shipment data
          fetch(`/api/shipments/${shipmentId}`)
            .then((res) => res.json())
            .then((data) => setShipmentData(data))
            .catch(console.error)
        }}
      />
      <ContainerAssignmentDialog
        open={containerDialogOpen}
        onOpenChange={setContainerDialogOpen}
        shipmentId={shipmentId}
        currentContainers={shipmentData?.containerNumbers}
        onAssign={(containers) => {
          // Refresh shipment data
          fetch(`/api/shipments/${shipmentId}`)
            .then((res) => res.json())
            .then((data) => setShipmentData(data))
            .catch(console.error)
        }}
      />
    </div>
  )
}
