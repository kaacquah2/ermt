"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { Package, Search, FileText } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface InventoryItem {
  id: string
  producerId: string
  producer?: {
    name: string
    location?: string | null
    commodity: string
  }
  commodity: string
  quantity: string
  unit: string
  qualityGrade?: string | null
  location?: string | null
  harvestDate?: string | null
  status: string
}

export default function CommoditiesPage() {
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [filteredInventory, setFilteredInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedCommodity, setSelectedCommodity] = useState<InventoryItem | null>(null)
  const [quotationDialogOpen, setQuotationDialogOpen] = useState(false)
  const [quotationData, setQuotationData] = useState({
    quantity: "",
    destination: "",
    paymentTerms: "",
    notes: "",
  })
  const [submitting, setSubmitting] = useState(false)
  const { toast } = useToast()
  const router = useRouter()

  useEffect(() => {
    fetchCommodities()
  }, [])

  useEffect(() => {
    // Filter inventory based on search term
    if (searchTerm) {
      const filtered = inventory.filter(
        (item) =>
          item.commodity.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.producer?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.qualityGrade?.toLowerCase().includes(searchTerm.toLowerCase())
      )
      setFilteredInventory(filtered)
    } else {
      setFilteredInventory(inventory)
    }
  }, [searchTerm, inventory])

  const fetchCommodities = async () => {
    try {
      setLoading(true)
      // Fetch available inventory
      const inventoryResponse = await fetch("/api/inventory?status=available")
      if (!inventoryResponse.ok) {
        throw new Error("Failed to fetch inventory")
      }
      const inventoryData = await inventoryResponse.json()

      // Fetch producers to get producer details
      const producersResponse = await fetch("/api/producers")
      if (!producersResponse.ok) {
        throw new Error("Failed to fetch producers")
      }
      const producers = await producersResponse.json()

      // Combine inventory with producer data
      const enrichedInventory = inventoryData.map((item: InventoryItem) => ({
        ...item,
        producer: producers.find((p: any) => p.id === item.producerId),
      }))

      setInventory(enrichedInventory)
      setFilteredInventory(enrichedInventory)
    } catch (error) {
      console.error("Error fetching commodities:", error)
      toast({
        title: "Error",
        description: "Failed to load commodities",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleRequestQuotation = (item: InventoryItem) => {
    setSelectedCommodity(item)
    setQuotationData({
      quantity: "",
      destination: "",
      paymentTerms: "escrow",
      notes: "",
    })
    setQuotationDialogOpen(true)
  }

  const handleSubmitQuotation = async () => {
    if (!selectedCommodity) return

    if (!quotationData.quantity || !quotationData.destination) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    setSubmitting(true)
    try {
      // Create a message/request for quotation
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipientId: (selectedCommodity.producer as any)?.userId || selectedCommodity.producerId || "",
          subject: `Quotation Request: ${selectedCommodity.commodity}`,
          body: `Quotation Request Details:
          
Commodity: ${selectedCommodity.commodity}
Quantity: ${quotationData.quantity} ${selectedCommodity.unit}
Destination: ${quotationData.destination}
Payment Terms: ${quotationData.paymentTerms}
Quality Grade: ${selectedCommodity.qualityGrade || "N/A"}
Producer Location: ${selectedCommodity.producer?.location || "N/A"}

Additional Notes:
${quotationData.notes || "None"}`,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Quotation request sent successfully",
        })
        setQuotationDialogOpen(false)
        setSelectedCommodity(null)
        setQuotationData({
          quantity: "",
          destination: "",
          paymentTerms: "escrow",
          notes: "",
        })
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to send quotation request")
      }
    } catch (error) {
      console.error("Error submitting quotation:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to send quotation request",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={6} columns={4} />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Commodity Marketplace</h1>
        <p className="text-slate-600 mt-1">Browse and purchase from verified producers</p>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
              <Input
                placeholder="Search commodities, producers, or quality grades..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Commodities Grid */}
      {filteredInventory.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No commodities available"
          description={searchTerm ? "Try adjusting your search terms" : "No commodities are currently available for purchase"}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredInventory.map((item) => (
            <Card key={item.id} className="overflow-hidden hover:shadow-lg transition-shadow">
              <div className="bg-gradient-to-br from-blue-50 to-cyan-50 p-8 text-center">
                <Package className="h-16 w-16 mx-auto text-blue-600" />
              </div>
              <CardContent className="p-6">
                <h3 className="font-bold text-slate-900 mb-1 text-lg">{item.commodity}</h3>
                <p className="text-sm text-slate-600 mb-4">{item.producer?.name || "Unknown Producer"}</p>

                <div className="space-y-2 mb-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Available</span>
                    <span className="font-semibold text-slate-900">
                      {parseFloat(item.quantity).toLocaleString()} {item.unit}
                    </span>
                  </div>
                  {item.qualityGrade && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Quality Grade</span>
                      <span className="font-semibold text-slate-900">{item.qualityGrade}</span>
                    </div>
                  )}
                  {item.location && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Location</span>
                      <span className="font-semibold text-slate-900">{item.location}</span>
                    </div>
                  )}
                  {item.producer?.location && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Origin</span>
                      <span className="font-semibold text-slate-900">{item.producer.location}</span>
                    </div>
                  )}
                </div>

                {item.qualityGrade && (
                  <div className="mb-4">
                    <p className="text-xs text-slate-600 mb-2">Quality</p>
                    <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded">
                      {item.qualityGrade}
                    </span>
                  </div>
                )}

                <Button
                  className="w-full"
                  onClick={() => handleRequestQuotation(item)}
                >
                  Request Quotation
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Quotation Request Dialog */}
      <Dialog open={quotationDialogOpen} onOpenChange={setQuotationDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Request Quotation</DialogTitle>
            <DialogDescription>
              Request a quotation for {selectedCommodity?.commodity} from {selectedCommodity?.producer?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Commodity</Label>
                <Input value={selectedCommodity?.commodity || ""} disabled className="mt-1" />
              </div>
              <div>
                <Label>Available Quantity</Label>
                <Input
                  value={`${selectedCommodity ? parseFloat(selectedCommodity.quantity).toLocaleString() : ""} ${selectedCommodity?.unit || ""}`}
                  disabled
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="quantity">Requested Quantity *</Label>
              <Input
                id="quantity"
                type="number"
                step="0.01"
                placeholder="Enter quantity"
                value={quotationData.quantity}
                onChange={(e) => setQuotationData({ ...quotationData, quantity: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="destination">Destination Port/Country *</Label>
              <Input
                id="destination"
                placeholder="e.g., Tema Port, Ghana"
                value={quotationData.destination}
                onChange={(e) => setQuotationData({ ...quotationData, destination: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="paymentTerms">Payment Terms</Label>
              <Select
                value={quotationData.paymentTerms}
                onValueChange={(value) => setQuotationData({ ...quotationData, paymentTerms: value })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="escrow">Escrow</SelectItem>
                  <SelectItem value="letter-of-credit">Letter of Credit (L/C)</SelectItem>
                  <SelectItem value="30-days-bl">30 Days from Bill of Lading</SelectItem>
                  <SelectItem value="advance">Advance Payment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="notes">Additional Notes</Label>
              <Textarea
                id="notes"
                placeholder="Any special requirements or questions..."
                value={quotationData.notes}
                onChange={(e) => setQuotationData({ ...quotationData, notes: e.target.value })}
                className="mt-1 min-h-[100px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setQuotationDialogOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button onClick={handleSubmitQuotation} disabled={submitting}>
              {submitting ? "Sending..." : "Send Quotation Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
