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

interface DocumentVerificationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  documentId: string
  currentStatus: string
  onSuccess: () => void
}

export function DocumentVerificationDialog({
  open,
  onOpenChange,
  documentId,
  currentStatus,
  onSuccess,
}: DocumentVerificationDialogProps) {
  const [status, setStatus] = useState<"verified" | "rejected">("verified")
  const [comments, setComments] = useState("")
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const handleSubmit = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/documents/${documentId}/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status,
          comments: comments || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: `Document ${status === "verified" ? "verified" : "rejected"} successfully`,
        })
        onOpenChange(false)
        setComments("")
        setStatus("verified")
        onSuccess()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to verify document",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error verifying document:", error)
      toast({
        title: "Error",
        description: "Failed to verify document",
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
          <DialogTitle>Verify Document</DialogTitle>
          <DialogDescription>
            Verify or reject this document. Current status: {currentStatus}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="verification-status">Verification Status *</Label>
            <Select value={status} onValueChange={(v: "verified" | "rejected") => setStatus(v)}>
              <SelectTrigger className="mt-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="verification-comments">
              Comments {status === "rejected" && "*"}
            </Label>
            <Textarea
              id="verification-comments"
              placeholder={
                status === "rejected"
                  ? "Please provide a reason for rejection..."
                  : "Add any comments about this verification..."
              }
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              className="mt-2"
              required={status === "rejected"}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={loading || (status === "rejected" && !comments.trim())}
          >
            {loading ? "Processing..." : status === "verified" ? "Verify" : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
