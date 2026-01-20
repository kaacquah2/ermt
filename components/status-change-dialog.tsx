"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface StatusChangeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentStatus: string
  entityType: "contract" | "shipment" | "invoice"
  entityId: string
  availableStatuses: string[]
  onStatusChange: () => void
  requireComment?: boolean
}

export function StatusChangeDialog({
  open,
  onOpenChange,
  currentStatus,
  entityType,
  entityId,
  availableStatuses,
  onStatusChange,
  requireComment = false,
}: StatusChangeDialogProps) {
  const [newStatus, setNewStatus] = useState("")
  const [comment, setComment] = useState("")
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const handleStatusChange = async () => {
    if (!newStatus) {
      toast({
        title: "Error",
        description: "Please select a status",
        variant: "destructive",
      })
      return
    }

    if (requireComment && !comment.trim()) {
      toast({
        title: "Error",
        description: "Please provide a reason or comment for this status change",
        variant: "destructive",
      })
      return
    }

    try {
      setLoading(true)
      const response = await fetch(`/api/${entityType}s/${entityId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: newStatus,
          comment: comment.trim() || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
        setNewStatus("")
        setComment("")
        onOpenChange(false)
        onStatusChange()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to update status",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error updating status:", error)
      toast({
        title: "Error",
        description: "Failed to update status",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const getStatusLabel = (status: string) => {
    return status
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change Status</DialogTitle>
          <DialogDescription>
            Update the status of this {entityType}. Current status:{" "}
            <span className="font-medium">{getStatusLabel(currentStatus)}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="status">New Status</Label>
            <Select value={newStatus} onValueChange={setNewStatus}>
              <SelectTrigger id="status" className="mt-2">
                <SelectValue placeholder="Select a status" />
              </SelectTrigger>
              <SelectContent>
                {availableStatuses
                  .filter((status) => status !== currentStatus)
                  .map((status) => (
                    <SelectItem key={status} value={status}>
                      {getStatusLabel(status)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="comment">
              {requireComment ? "Reason/Comment *" : "Reason/Comment (optional)"}
            </Label>
            <Textarea
              id="comment"
              placeholder={
                requireComment
                  ? "Please provide a reason for this status change..."
                  : "Add any comments about this status change..."
              }
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="mt-2"
              required={requireComment}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleStatusChange}
            disabled={loading || !newStatus || (requireComment && !comment.trim())}
          >
            {loading ? "Updating..." : "Update Status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
