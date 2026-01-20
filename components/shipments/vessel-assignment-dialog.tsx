"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { Search, Plus, Check } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

interface VesselAssignmentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  shipmentId: string
  currentVessel?: string | null
  onAssign: (vessel: string) => void
}

// Common vessel names for quick selection
const COMMON_VESSELS = [
  "MV Atlantic Star",
  "MV Pacific Express",
  "MV Global Trader",
  "MV Ocean Voyager",
  "MV Maritime Carrier",
  "MV Trade Wind",
  "MV Cargo Master",
  "MV Shipping Line",
]

export function VesselAssignmentDialog({
  open,
  onOpenChange,
  shipmentId,
  currentVessel,
  onAssign,
}: VesselAssignmentDialogProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [customVessel, setCustomVessel] = useState("")
  const [selectedVessel, setSelectedVessel] = useState<string | null>(currentVessel || null)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    if (open) {
      setSelectedVessel(currentVessel || null)
      setCustomVessel("")
      setSearchQuery("")
    }
  }, [open, currentVessel])

  const filteredVessels = COMMON_VESSELS.filter((vessel) =>
    vessel.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleSelectVessel = (vessel: string) => {
    setSelectedVessel(vessel)
    setCustomVessel("")
  }

  const handleUseCustom = () => {
    if (customVessel.trim()) {
      setSelectedVessel(customVessel.trim())
    }
  }

  const handleAssign = async () => {
    if (!selectedVessel) {
      toast({
        title: "Validation Error",
        description: "Please select or enter a vessel name",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      // Update shipment with vessel assignment
      const response = await fetch(`/api/shipments/${shipmentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          vessel: selectedVessel,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: `Vessel "${selectedVessel}" assigned successfully`,
        })
        onAssign(selectedVessel)
        onOpenChange(false)
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to assign vessel")
      }
    } catch (error) {
      console.error("Error assigning vessel:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to assign vessel",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Assign Vessel</DialogTitle>
          <DialogDescription>
            Select a vessel from the list or enter a custom vessel name for this shipment.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Search/Filter */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
            <Input
              placeholder="Search vessels..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Common Vessels List */}
          {filteredVessels.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Select from common vessels:</Label>
              <div className="grid grid-cols-1 gap-2 max-h-[200px] overflow-y-auto">
                {filteredVessels.map((vessel) => (
                  <Card
                    key={vessel}
                    className={`cursor-pointer transition-colors ${
                      selectedVessel === vessel
                        ? "border-blue-500 bg-blue-50"
                        : "hover:bg-slate-50"
                    }`}
                    onClick={() => handleSelectVessel(vessel)}
                  >
                    <CardContent className="p-3 flex items-center justify-between">
                      <span className="text-sm font-medium">{vessel}</span>
                      {selectedVessel === vessel && (
                        <Check className="h-4 w-4 text-blue-500" />
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Custom Vessel Input */}
          <div className="space-y-2 pt-4 border-t">
            <Label htmlFor="custom-vessel" className="text-sm font-medium">
              Or enter custom vessel name:
            </Label>
            <div className="flex gap-2">
              <Input
                id="custom-vessel"
                placeholder="e.g., MV Custom Vessel Name"
                value={customVessel}
                onChange={(e) => setCustomVessel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && customVessel.trim()) {
                    handleUseCustom()
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleUseCustom}
                disabled={!customVessel.trim()}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {customVessel.trim() && selectedVessel === customVessel.trim() && (
              <p className="text-xs text-green-600 flex items-center gap-1">
                <Check className="h-3 w-3" />
                Custom vessel selected
              </p>
            )}
          </div>

          {/* Selected Vessel Display */}
          {selectedVessel && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
              <p className="text-sm text-slate-600">Selected vessel:</p>
              <p className="text-sm font-semibold text-blue-900">{selectedVessel}</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button onClick={handleAssign} disabled={!selectedVessel || loading}>
            {loading ? "Assigning..." : "Assign Vessel"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
