"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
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
import { useSession } from "next-auth/react"
import { DocumentUploadDialog } from "@/components/document-upload-dialog"
import { Upload } from "lucide-react"

const inventorySchema = z.object({
  commodity: z.string().min(1, "Commodity is required"),
  quantity: z.string().min(1, "Quantity is required"),
  unit: z.string().min(1, "Unit is required"),
  qualityGrade: z.string().optional(),
  location: z.string().optional(),
  harvestDate: z.string().optional(),
  expiryDate: z.string().optional(),
  status: z.string().default("available"),
  notes: z.string().optional(),
})

type InventoryFormValues = z.infer<typeof inventorySchema>

export default function NewInventoryPage() {
  const router = useRouter()
  const { toast } = useToast()
  const { data: session } = useSession()
  const currentUserId = session?.user?.id
  const [producerId, setProducerId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [inventoryId, setInventoryId] = useState<string | null>(null)

  const form = useForm<InventoryFormValues>({
    resolver: zodResolver(inventorySchema),
    defaultValues: {
      status: "available",
      unit: "kg",
    },
  })

  useEffect(() => {
    const fetchProducerId = async () => {
      try {
        const response = await fetch("/api/producers")
        if (response.ok) {
          const producers = await response.json()
          const userProducer = producers.find((p: any) => p.userId === currentUserId)
          if (userProducer) {
            setProducerId(userProducer.id)
          } else {
            toast({
              title: "Error",
              description: "No producer profile found. Please contact an administrator.",
              variant: "destructive",
            })
          }
        }
      } catch (error) {
        console.error("Error fetching producer:", error)
        toast({
          title: "Error",
          description: "Failed to load producer information",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    if (currentUserId) {
      fetchProducerId()
    } else {
      setLoading(false)
    }
  }, [currentUserId, toast])

  const onSubmit = async (data: InventoryFormValues) => {
    if (!producerId) {
      toast({
        title: "Error",
        description: "Producer ID not found",
        variant: "destructive",
      })
      return
    }

    try {
      const response = await fetch("/api/inventory", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...data,
          producerId,
          quantity: data.quantity,
          harvestDate: data.harvestDate ? new Date(data.harvestDate).toISOString() : null,
          expiryDate: data.expiryDate ? new Date(data.expiryDate).toISOString() : null,
        }),
      })

      if (response.ok) {
        const inventory = await response.json()
        setInventoryId(inventory.id)
        toast({
          title: "Success",
          description: "Inventory item created successfully",
        })
        // Option to upload quality certificate
        setUploadDialogOpen(true)
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to create inventory item",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error creating inventory:", error)
      toast({
        title: "Error",
        description: "Failed to create inventory item",
        variant: "destructive",
      })
    }
  }

  const handleUploadSuccess = () => {
    setUploadDialogOpen(false)
    router.push("/producer/inventory")
  }

  const handleSkipUpload = () => {
    setUploadDialogOpen(false)
    router.push("/producer/inventory")
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="p-6 text-center text-slate-600">Loading...</div>
      </div>
    )
  }

  if (!producerId) {
    return (
      <div className="space-y-6">
        <div>
          <Button variant="outline" onClick={() => router.push("/producer/inventory")}>
            ← Back
          </Button>
          <h1 className="text-3xl font-bold text-slate-900 mt-4">Add Inventory Item</h1>
        </div>
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-slate-600">No producer profile found. Please contact an administrator.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <Button variant="outline" onClick={() => router.push("/producer/inventory")}>
          ← Back
        </Button>
        <h1 className="text-3xl font-bold text-slate-900 mt-4">Add Inventory Item</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Inventory Details</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="commodity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Commodity *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Cocoa Beans, Gold Ore" {...field} />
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
                        <Input type="number" step="0.01" placeholder="0.00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="unit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select unit" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="kg">Kilograms (kg)</SelectItem>
                          <SelectItem value="tonnes">Tonnes</SelectItem>
                          <SelectItem value="bags">Bags</SelectItem>
                          <SelectItem value="pieces">Pieces</SelectItem>
                          <SelectItem value="liters">Liters</SelectItem>
                          <SelectItem value="gallons">Gallons</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="qualityGrade"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quality Grade</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Grade A, Premium" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Storage Location</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Warehouse A, Storage Unit 5" {...field} />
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
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="available">Available</SelectItem>
                          <SelectItem value="reserved">Reserved</SelectItem>
                          <SelectItem value="sold">Sold</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="harvestDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Harvest Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="expiryDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Expiry Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Additional notes about this inventory item..."
                        className="min-h-[100px]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-4">
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Creating..." : "Create Inventory Item"}
                </Button>
                <Button type="button" variant="outline" onClick={() => router.push("/producer/inventory")}>
                  Cancel
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {inventoryId && (
        <DocumentUploadDialog
          open={uploadDialogOpen}
          onOpenChange={(open) => {
            setUploadDialogOpen(open)
            if (!open) {
              handleSkipUpload()
            }
          }}
          contractId={undefined}
          onSuccess={handleUploadSuccess}
        />
      )}
    </div>
  )
}
