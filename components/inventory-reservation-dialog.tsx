"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { LoadingSkeleton } from "@/components/loading-skeleton"

interface InventoryItem {
  id: string
  commodity: string
  quantity: string
  unit: string
  qualityGrade?: string | null
  location?: string | null
  status: string
}

interface InventoryReservationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  contractId: string
  contractCommodity: string
  contractQuantity: string
  contractUnit: string
  producerId?: string
  onSuccess: () => void
}

export function InventoryReservationDialog({
  open,
  onOpenChange,
  contractId,
  contractCommodity,
  contractQuantity,
  contractUnit,
  producerId,
  onSuccess,
}: InventoryReservationDialogProps) {
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [selectedItemId, setSelectedItemId] = useState<string>("")
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    if (open && producerId) {
      fetchAvailableInventory()
    }
  }, [open, producerId])

  const fetchAvailableInventory = async () => {
    try {
      setFetching(true)
      const response = await fetch(`/api/inventory/producer/${producerId}`)
      if (response.ok) {
        const data = await response.json()
        // Filter for available items matching the contract commodity and unit
        const available = data.filter(
          (item: InventoryItem) =>
            item.status === "available" &&
            item.commodity === contractCommodity &&
            item.unit === contractUnit &&
            parseFloat(item.quantity) >= parseFloat(contractQuantity)
        )
        setInventoryItems(available)
      } else {
        toast({
          title: "Error",
          description: "Failed to load inventory",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching inventory:", error)
      toast({
        title: "Error",
        description: "Failed to load inventory",
        variant: "destructive",
      })
    } finally {
      setFetching(false)
    }
  }

  const handleReserve = async () => {
    if (!selectedItemId) {
      toast({
        title: "Error",
        description: "Please select an inventory item",
        variant: "destructive",
      })
      return
    }

    try {
      setLoading(true)
      const response = await fetch(`/api/inventory/${selectedItemId}/reserve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contractId,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Inventory reserved successfully",
        })
        onOpenChange(false)
        setSelectedItemId("")
        onSuccess()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to reserve inventory",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error reserving inventory:", error)
      toast({
        title: "Error",
        description: "Failed to reserve inventory",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reserve Inventory</DialogTitle>
          <DialogDescription>
            Select an inventory item to reserve for this contract.
            <br />
            <span className="text-sm text-muted-foreground mt-2 block">
              Required: {contractQuantity} {contractUnit} of {contractCommodity}
            </span>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {fetching ? (
            <LoadingSkeleton.TableSkeleton rows={3} columns={1} />
          ) : inventoryItems.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No available inventory items found.</p>
              <p className="text-sm mt-2">
                Make sure you have available items matching: {contractCommodity} ({contractUnit})
              </p>
            </div>
          ) : (
            <div>
              <Label htmlFor="inventory-item">Select Inventory Item *</Label>
              <Select value={selectedItemId} onValueChange={setSelectedItemId}>
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="Select an inventory item" />
                </SelectTrigger>
                <SelectContent>
                  {inventoryItems.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.quantity} {item.unit} - {item.commodity}
                      {item.qualityGrade && ` (${item.qualityGrade})`}
                      {item.location && ` - ${item.location}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedItemId && (
                <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-900 rounded-md">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    This will reserve the selected inventory item for contract {contractId}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleReserve}
            disabled={loading || !selectedItemId || inventoryItems.length === 0}
          >
            {loading ? "Reserving..." : "Reserve Inventory"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
