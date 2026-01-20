"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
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

interface KYCStatusDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  buyerId: string
  currentStatus: string
  onSuccess: () => void
}

export function KYCStatusDialog({
  open,
  onOpenChange,
  buyerId,
  currentStatus,
  onSuccess,
}: KYCStatusDialogProps) {
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("approved")
  const [notes, setNotes] = useState("")
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const handleSubmit = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/buyers/${buyerId}/kyc`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          kycStatus: status,
          kycNotes: notes || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "KYC status updated successfully",
        })
        onOpenChange(false)
        setNotes("")
        onSuccess()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to update KYC status",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error updating KYC status:", error)
      toast({
        title: "Error",
        description: "Failed to update KYC status",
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
          <DialogTitle>Update KYC Status</DialogTitle>
          <DialogDescription>
            Update the KYC verification status for this buyer. Current status: {currentStatus}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="kyc-status">KYC Status *</Label>
            <Select value={status} onValueChange={(v: "pending" | "approved" | "rejected") => setStatus(v)}>
              <SelectTrigger className="mt-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="kyc-notes">Notes</Label>
            <Textarea
              id="kyc-notes"
              placeholder="Add any notes about the KYC verification..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-2"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? "Updating..." : "Update Status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
