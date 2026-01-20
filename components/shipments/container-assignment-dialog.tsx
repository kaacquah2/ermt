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
import { Plus, X, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"

interface ContainerAssignmentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  shipmentId: string
  currentContainers?: string[] | null
  onAssign: (containers: string[]) => void
}

export function ContainerAssignmentDialog({
  open,
  onOpenChange,
  shipmentId,
  currentContainers,
  onAssign,
}: ContainerAssignmentDialogProps) {
  const [containers, setContainers] = useState<string[]>([])
  const [newContainer, setNewContainer] = useState("")
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    if (open) {
      setContainers(currentContainers || [])
      setNewContainer("")
    }
  }, [open, currentContainers])

  const handleAddContainer = () => {
    const trimmed = newContainer.trim().toUpperCase()
    if (!trimmed) {
      toast({
        title: "Validation Error",
        description: "Please enter a container number",
        variant: "destructive",
      })
      return
    }

    if (containers.includes(trimmed)) {
      toast({
        title: "Duplicate Container",
        description: "This container number is already added",
        variant: "destructive",
      })
      return
    }

    // Basic container number validation (ISO 6346 format: 4 letters + 7 digits + check digit)
    // Simplified: at least 4 characters
    if (trimmed.length < 4) {
      toast({
        title: "Invalid Format",
        description: "Container number should be at least 4 characters",
        variant: "destructive",
      })
      return
    }

    setContainers([...containers, trimmed])
    setNewContainer("")
  }

  const handleRemoveContainer = (index: number) => {
    setContainers(containers.filter((_, i) => i !== index))
  }

  const handleAssign = async () => {
    if (containers.length === 0) {
      toast({
        title: "Validation Error",
        description: "Please add at least one container number",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      // Update shipment with container numbers
      const response = await fetch(`/api/shipments/${shipmentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          containerNumbers: containers,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: `${containers.length} container(s) assigned successfully`,
        })
        onAssign(containers)
        onOpenChange(false)
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to assign containers")
      }
    } catch (error) {
      console.error("Error assigning containers:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to assign containers",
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
          <DialogTitle>Assign Containers</DialogTitle>
          <DialogDescription>
            Add container numbers for this shipment. Container numbers are automatically converted to uppercase.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Add Container Input */}
          <div className="space-y-2">
            <Label htmlFor="container-number" className="text-sm font-medium">
              Container Number
            </Label>
            <div className="flex gap-2">
              <Input
                id="container-number"
                placeholder="e.g., ABCD1234567"
                value={newContainer}
                onChange={(e) => setNewContainer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    handleAddContainer()
                  }
                }}
                maxLength={20}
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleAddContainer}
                disabled={!newContainer.trim()}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-slate-500">
              Enter container number and press Enter or click the + button
            </p>
          </div>

          {/* Container List */}
          {containers.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">
                Assigned Containers ({containers.length})
              </Label>
              <div className="border rounded-md p-3 space-y-2 max-h-[300px] overflow-y-auto">
                {containers.map((container, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-2 bg-slate-50 rounded-md hover:bg-slate-100 transition-colors"
                  >
                    <Badge variant="secondary" className="font-mono text-sm">
                      {container}
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveContainer(index)}
                      className="h-8 w-8 p-0"
                    >
                      <X className="h-4 w-4 text-slate-500" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {containers.length === 0 && (
            <div className="text-center py-8 text-slate-500 text-sm">
              No containers added yet. Add container numbers above.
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
          <Button onClick={handleAssign} disabled={containers.length === 0 || loading}>
            {loading ? "Assigning..." : `Assign ${containers.length} Container(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
