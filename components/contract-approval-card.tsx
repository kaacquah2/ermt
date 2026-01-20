"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface Approval {
  id: string
  department: string
  status: string
  comments?: string | null
  approverName?: string | null
  approverEmail?: string | null
  approvedAt?: string | null
  createdAt: string
}

interface ContractApprovalCardProps {
  approval: Approval
  contractId: string
  onUpdate: () => void
  canApprove: boolean
}

export function ContractApprovalCard({
  approval,
  contractId,
  onUpdate,
  canApprove,
}: ContractApprovalCardProps) {
  const [approveDialogOpen, setApproveDialogOpen] = useState(false)
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false)
  const [comments, setComments] = useState("")
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const handleApprove = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/contracts/${contractId}/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          department: approval.department,
          comments: comments || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Contract approved successfully",
        })
        setApproveDialogOpen(false)
        setComments("")
        onUpdate()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to approve contract",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error approving contract:", error)
      toast({
        title: "Error",
        description: "Failed to approve contract",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleReject = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/contracts/${contractId}/reject`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          department: approval.department,
          comments: comments || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Contract rejected",
        })
        setRejectDialogOpen(false)
        setComments("")
        onUpdate()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to reject contract",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error rejecting contract:", error)
      toast({
        title: "Error",
        description: "Failed to reject contract",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="capitalize">{approval.department} Approval</CardTitle>
            <StatusBadge status={approval.status} />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {approval.approverName && (
            <div>
              <p className="text-sm text-slate-600">Approved by</p>
              <p className="font-medium">{approval.approverName}</p>
              {approval.approverEmail && (
                <p className="text-xs text-slate-500">{approval.approverEmail}</p>
              )}
            </div>
          )}

          {approval.approvedAt && (
            <div>
              <p className="text-sm text-slate-600">Approved on</p>
              <p className="font-medium">
                {new Date(approval.approvedAt).toLocaleString()}
              </p>
            </div>
          )}

          {approval.comments && (
            <div>
              <p className="text-sm text-slate-600 mb-1">Comments</p>
              <p className="text-sm text-slate-900">{approval.comments}</p>
            </div>
          )}

          {approval.status === "pending" && canApprove && (
            <div className="flex gap-2 pt-2">
              <Button
                size="sm"
                onClick={() => setApproveDialogOpen(true)}
                className="flex-1"
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setRejectDialogOpen(true)}
                className="flex-1"
              >
                Reject
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Approve Dialog */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Contract</DialogTitle>
            <DialogDescription>
              Approve this contract for the {approval.department} department.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="approve-comments">Comments (optional)</Label>
              <Textarea
                id="approve-comments"
                placeholder="Add any comments about this approval..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="mt-2"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleApprove} disabled={loading}>
              {loading ? "Approving..." : "Approve"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Contract</DialogTitle>
            <DialogDescription>
              Reject this contract for the {approval.department} department. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="reject-comments">Reason for rejection *</Label>
              <Textarea
                id="reject-comments"
                placeholder="Please provide a reason for rejection..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="mt-2"
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={loading || !comments.trim()}
            >
              {loading ? "Rejecting..." : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
