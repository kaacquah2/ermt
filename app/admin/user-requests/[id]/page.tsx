"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Breadcrumb } from "@/components/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { StatusBadge } from "@/components/status-badge"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { ArrowLeft, CheckCircle, XCircle, Shield, UserPlus, Mail, Calendar, Building, Briefcase } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface UserRequest {
  id: string
  requestNumber: string
  fullName: string
  staffId: string | null
  email: string
  department: string | null
  jobTitle: string
  employmentType: string | null
  startDate: string | null
  phone: string | null
  status: string
  requestedRole: string
  approvalLimit: string | null
  initiatedBy: string
  initiatedAt: string
  managerId: string | null
  managerApprovedAt: string | null
  managerComments: string | null
  requiresComplianceReview: boolean
  complianceReviewedBy: string | null
  complianceReviewedAt: string | null
  complianceComments: string | null
  provisionedBy: string | null
  provisionedAt: string | null
  userId: string | null
  rejectedBy: string | null
  rejectedAt: string | null
  rejectionReason: string | null
  createdAt: string
  updatedAt: string
  initiatorName: string | null
}

export default function UserRequestDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { data: session } = useSession()
  const { toast } = useToast()
  const requestId = params.id as string
  const [request, setRequest] = useState<UserRequest | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showApproveDialog, setShowApproveDialog] = useState(false)
  const [showRejectDialog, setShowRejectDialog] = useState(false)
  const [showComplianceDialog, setShowComplianceDialog] = useState(false)
  const [showProvisionDialog, setShowProvisionDialog] = useState(false)
  const [comments, setComments] = useState("")
  const [complianceApproved, setComplianceApproved] = useState(true)

  const fetchRequest = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`/api/user-requests/${requestId}`)
      if (response.ok) {
        const data = await response.json()
        setRequest(data)
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || "Failed to load request")
      }
    } catch (error) {
      console.error("Error fetching request:", error)
      setError("Failed to load request")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRequest()
  }, [requestId])

  const handleApprove = async () => {
    try {
      const response = await fetch(`/api/user-requests/${requestId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comments }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Request approved successfully",
        })
        setShowApproveDialog(false)
        setComments("")
        fetchRequest()
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to approve request",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error approving request:", error)
      toast({
        title: "Error",
        description: "Failed to approve request",
        variant: "destructive",
      })
    }
  }

  const handleReject = async () => {
    if (!comments.trim()) {
      toast({
        title: "Error",
        description: "Please provide a rejection reason",
        variant: "destructive",
      })
      return
    }

    try {
      const response = await fetch(`/api/user-requests/${requestId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: comments }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Request rejected",
        })
        setShowRejectDialog(false)
        setComments("")
        fetchRequest()
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to reject request",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error rejecting request:", error)
      toast({
        title: "Error",
        description: "Failed to reject request",
        variant: "destructive",
      })
    }
  }

  const handleComplianceReview = async () => {
    try {
      const response = await fetch(`/api/user-requests/${requestId}/compliance-review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved: complianceApproved, comments }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: `Request ${complianceApproved ? "approved" : "rejected"} by compliance`,
        })
        setShowComplianceDialog(false)
        setComments("")
        fetchRequest()
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to review request",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error reviewing request:", error)
      toast({
        title: "Error",
        description: "Failed to review request",
        variant: "destructive",
      })
    }
  }

  const handleProvision = async () => {
    try {
      const response = await fetch(`/api/user-requests/${requestId}/provision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "User account provisioned successfully",
        })
        setShowProvisionDialog(false)
        fetchRequest()
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to provision account",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error provisioning account:", error)
      toast({
        title: "Error",
        description: "Failed to provision account",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return <LoadingSkeleton.DetailPageSkeleton />
  }

  if (error || !request) {
    return <ErrorState title="Failed to load request" description={error || "Request not found"} onRetry={fetchRequest} />
  }

  const canApprove = 
    request.status === "pending_approval" &&
    (request.managerId === session?.user?.id || session?.user?.role === "Super Admin")
  
  const canReview = 
    request.status === "approved_by_manager" &&
    request.requiresComplianceReview &&
    (session?.user?.role === "Compliance Officer" || session?.user?.role === "Super Admin")
  
  const canProvision = 
    (request.status === "security_cleared" || request.status === "approved_by_manager") &&
    (session?.user?.role === "System Admin" || session?.user?.role === "Super Admin")

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "User Requests", href: "/admin/user-requests" },
          { label: request.requestNumber },
        ]}
      />

      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            {request.fullName}
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Request #{request.requestNumber}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          {canApprove && (
            <>
              <Button onClick={() => setShowApproveDialog(true)}>
                <CheckCircle className="mr-2 h-4 w-4" />
                Approve
              </Button>
              <Button variant="destructive" onClick={() => setShowRejectDialog(true)}>
                <XCircle className="mr-2 h-4 w-4" />
                Reject
              </Button>
            </>
          )}
          {canReview && (
            <Button onClick={() => setShowComplianceDialog(true)}>
              <Shield className="mr-2 h-4 w-4" />
              Compliance Review
            </Button>
          )}
          {canProvision && (
            <Button onClick={() => setShowProvisionDialog(true)}>
              <UserPlus className="mr-2 h-4 w-4" />
              Provision Account
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Staff Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Full Name</Label>
                  <p className="mt-1 font-medium">{request.fullName}</p>
                </div>
                <div>
                  <Label>Staff ID</Label>
                  <p className="mt-1 font-medium">{request.staffId || "N/A"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    Email
                  </Label>
                  <p className="mt-1 font-medium">{request.email}</p>
                </div>
                <div>
                  <Label className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4" />
                    Job Title
                  </Label>
                  <p className="mt-1 font-medium">{request.jobTitle}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="flex items-center gap-2">
                    <Building className="h-4 w-4" />
                    Department
                  </Label>
                  <p className="mt-1 font-medium capitalize">
                    {request.department ? request.department.replace("-", " ") : "N/A"}
                  </p>
                </div>
                <div>
                  <Label>Employment Type</Label>
                  <p className="mt-1 font-medium capitalize">{request.employmentType || "N/A"}</p>
                </div>
              </div>
              <div>
                <Label>Requested Role</Label>
                <p className="mt-1 font-medium capitalize">
                  {request.requestedRole.replace("-", " ")}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Workflow Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Current Status</Label>
                <div className="mt-1">
                  <StatusBadge status={request.status} />
                </div>
              </div>
              {request.managerApprovedAt && (
                <div>
                  <Label>Manager Approval</Label>
                  <p className="mt-1 text-sm text-slate-600">
                    Approved on {new Date(request.managerApprovedAt).toLocaleString()}
                  </p>
                  {request.managerComments && (
                    <p className="mt-1 text-sm italic">{request.managerComments}</p>
                  )}
                </div>
              )}
              {request.complianceReviewedAt && (
                <div>
                  <Label>Compliance Review</Label>
                  <p className="mt-1 text-sm text-slate-600">
                    Reviewed on {new Date(request.complianceReviewedAt).toLocaleString()}
                  </p>
                  {request.complianceComments && (
                    <p className="mt-1 text-sm italic">{request.complianceComments}</p>
                  )}
                </div>
              )}
              {request.provisionedAt && (
                <div>
                  <Label>Provisioning</Label>
                  <p className="mt-1 text-sm text-slate-600">
                    Provisioned on {new Date(request.provisionedAt).toLocaleString()}
                  </p>
                </div>
              )}
              {request.rejectedAt && (
                <div>
                  <Label>Rejection</Label>
                  <p className="mt-1 text-sm text-red-600">
                    Rejected on {new Date(request.rejectedAt).toLocaleString()}
                  </p>
                  {request.rejectionReason && (
                    <p className="mt-1 text-sm italic">{request.rejectionReason}</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Request Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Request Number</Label>
                <p className="mt-1 font-mono text-sm">{request.requestNumber}</p>
              </div>
              <div>
                <Label>Initiated By</Label>
                <p className="mt-1 text-sm">{request.initiatorName || "N/A"}</p>
              </div>
              <div>
                <Label className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Created
                </Label>
                <p className="mt-1 text-sm">
                  {new Date(request.createdAt).toLocaleString()}
                </p>
              </div>
              {request.requiresComplianceReview && (
                <div>
                  <Label className="flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    Compliance Review Required
                  </Label>
                  <p className="mt-1 text-sm text-amber-600">Yes</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Approve Dialog */}
      <Dialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve User Request</DialogTitle>
            <DialogDescription>
              Approve this user request. It will proceed to the next step in the workflow.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Comments (Optional)</Label>
              <Textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Add any comments..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApproveDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleApprove}>Approve</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject User Request</DialogTitle>
            <DialogDescription>
              Reject this user request. Please provide a reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Rejection Reason *</Label>
              <Textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Please provide a reason for rejection..."
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleReject} disabled={!comments.trim()}>
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Compliance Review Dialog */}
      <Dialog open={showComplianceDialog} onOpenChange={setShowComplianceDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Compliance Review</DialogTitle>
            <DialogDescription>
              Review and approve or reject this request from a compliance perspective.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Decision</Label>
              <div className="flex gap-4 mt-2">
                <Button
                  variant={complianceApproved ? "default" : "outline"}
                  onClick={() => setComplianceApproved(true)}
                >
                  Approve
                </Button>
                <Button
                  variant={!complianceApproved ? "destructive" : "outline"}
                  onClick={() => setComplianceApproved(false)}
                >
                  Reject
                </Button>
              </div>
            </div>
            <div>
              <Label>Comments</Label>
              <Textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Add compliance review comments..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowComplianceDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleComplianceReview}>
              {complianceApproved ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Provision Dialog */}
      <Dialog open={showProvisionDialog} onOpenChange={setShowProvisionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Provision User Account</DialogTitle>
            <DialogDescription>
              Create the user account and send activation email. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowProvisionDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleProvision}>Provision Account</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
