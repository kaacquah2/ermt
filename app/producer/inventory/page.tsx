"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { Package, Plus, Upload, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { useToast } from "@/hooks/use-toast"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { DocumentUploadDialog } from "@/components/document-upload-dialog"

interface InventoryItem {
  id: string
  producerId: string
  commodity: string
  quantity: string
  unit: string
  qualityGrade?: string | null
  location?: string | null
  harvestDate?: string | null
  expiryDate?: string | null
  status: string
  reservedForContractId?: string | null
  notes?: string | null
  createdAt: string
  updatedAt: string
}

export default function ProducerInventoryPage() {
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()
  const router = useRouter()
  const { data: session } = useSession()
  const currentUserId = session?.user?.id
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [selectedInventoryItem, setSelectedInventoryItem] = useState<InventoryItem | null>(null)

  // Get producer ID from user session or fetch producers
  const [producerId, setProducerId] = useState<string | null>(null)

  useEffect(() => {
    const fetchProducerId = async () => {
      try {
        // Fetch producers to find the one linked to current user
        const response = await fetch("/api/producers")
        if (response.ok) {
          const producers = await response.json()
          const userProducer = producers.find((p: any) => p.userId === currentUserId)
          if (userProducer) {
            setProducerId(userProducer.id)
          }
        }
      } catch (error) {
        console.error("Error fetching producer:", error)
      }
    }

    if (currentUserId) {
      fetchProducerId()
    }
  }, [currentUserId])

  const fetchInventory = async () => {
    if (!producerId) {
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`/api/inventory/producer/${producerId}`)
      if (response.ok) {
        const data = await response.json()
        setInventory(data)
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || "Failed to load inventory")
        toast({
          title: "Error",
          description: errorData.error || "Failed to load inventory",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching inventory:", error)
      setError("Failed to load inventory")
      toast({
        title: "Error",
        description: "Failed to load inventory",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (producerId) {
      fetchInventory()
    }
  }, [producerId])

  // Auto-refresh every 60 seconds
  useEffect(() => {
    if (!producerId) return
    const interval = setInterval(() => {
      fetchInventory()
    }, 60000)
    return () => clearInterval(interval)
  }, [producerId])

  const handleDelete = async (itemId: string) => {
    if (!confirm("Are you sure you want to delete this inventory item?")) return

    try {
      const response = await fetch(`/api/inventory/${itemId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Inventory item deleted successfully",
        })
        fetchInventory()
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to delete inventory item",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error deleting inventory:", error)
      toast({
        title: "Error",
        description: "Failed to delete inventory item",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={8} />
  }

  if (error) {
    return <ErrorState title="Failed to load inventory" description={error} onRetry={fetchInventory} />
  }

  if (!producerId) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-slate-900">My Inventory</h1>
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-slate-600">No producer profile found. Please contact an administrator.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Calculate statistics
  const totalQuantity = inventory.reduce((sum, item) => sum + parseFloat(item.quantity || "0"), 0)
  const availableQuantity = inventory
    .filter((item) => item.status === "available")
    .reduce((sum, item) => sum + parseFloat(item.quantity || "0"), 0)
  const reservedQuantity = inventory
    .filter((item) => item.status === "reserved")
    .reduce((sum, item) => sum + parseFloat(item.quantity || "0"), 0)

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">My Inventory</h1>
          <p className="text-slate-600 mt-1">Manage your product inventory</p>
        </div>
        <Button onClick={() => router.push("/producer/inventory/new")}>
          <Plus className="mr-2 h-4 w-4" />
          Add Inventory Item
        </Button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Inventory</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalQuantity.toLocaleString()}</div>
            <p className="text-xs text-slate-500 mt-1">All items</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Available</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{availableQuantity.toLocaleString()}</div>
            <p className="text-xs text-slate-500 mt-1">Ready for sale</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Reserved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{reservedQuantity.toLocaleString()}</div>
            <p className="text-xs text-slate-500 mt-1">For contracts</p>
          </CardContent>
        </Card>
      </div>

      {inventory.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No inventory items"
          description="Start by adding your first inventory item"
          action={{
            label: "Add Inventory Item",
            onClick: () => router.push("/producer/inventory/new"),
          }}
        />
      ) : (
        <EnhancedTable
          columns={[
            {
              header: "Commodity",
              accessor: "commodity",
              sortable: true,
              filterable: true,
            },
            {
              header: "Quantity",
              accessor: "quantity",
              sortable: true,
              render: (v, row) => `${v} ${row.unit}`,
            },
            {
              header: "Quality Grade",
              accessor: "qualityGrade",
              render: (v) => v || "N/A",
              sortable: true,
            },
            {
              header: "Location",
              accessor: "location",
              render: (v) => v || "N/A",
              sortable: true,
            },
            {
              header: "Harvest Date",
              accessor: "harvestDate",
              render: (v) => (v ? new Date(v).toLocaleDateString() : "N/A"),
              sortable: true,
            },
            {
              header: "Status",
              accessor: "status",
              render: (v) => <StatusBadge status={v || "available"} />,
              sortable: true,
              filterable: true,
              filterType: "select",
              filterOptions: [
                { label: "Available", value: "available" },
                { label: "Reserved", value: "reserved" },
                { label: "Sold", value: "sold" },
              ],
            },
            {
              header: "Reserved For",
              accessor: "reservedForContractId",
              render: (v) =>
                v ? (
                  <Button
                    variant="link"
                    className="p-0 h-auto"
                    onClick={() => router.push(`/contracts/${v}`)}
                  >
                    View Contract
                  </Button>
                ) : (
                  "N/A"
                ),
            },
            {
              header: "Actions",
              accessor: "id",
              render: (v, row) => (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/producer/inventory/${v}/edit`)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedInventoryItem(row)
                      setUploadDialogOpen(true)
                    }}
                    title="Upload Quality Certificate"
                  >
                    <Upload className="h-3 w-3 mr-1" />
                    Certificate
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDelete(v)}
                  >
                    Delete
                  </Button>
                </div>
              ),
              sortable: false,
            },
          ]}
          data={inventory}
          searchable={true}
          searchPlaceholder="Search inventory..."
          pagination={true}
          pageSize={10}
          exportFilename="inventory"
        />
      )}

      <DocumentUploadDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        contractId={selectedInventoryItem?.reservedForContractId || undefined}
        onSuccess={() => {
          setUploadDialogOpen(false)
          setSelectedInventoryItem(null)
          toast({
            title: "Success",
            description: "Quality certificate uploaded successfully",
          })
        }}
      />
    </div>
  )
}
