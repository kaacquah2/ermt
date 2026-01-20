"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { StatusBadge } from "@/components/status-badge"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { Plus, UserPlus, CheckCircle, XCircle, Clock, Shield, Users } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Table } from "@/components/table-component"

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

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending_approval: { label: "Pending Approval", color: "yellow", icon: Clock },
  approved_by_manager: { label: "Manager Approved", color: "blue", icon: CheckCircle },
  security_cleared: { label: "Security Cleared", color: "green", icon: Shield },
  rejected: { label: "Rejected", color: "red", icon: XCircle },
  provisioned: { label: "Provisioned", color: "purple", icon: UserPlus },
  active: { label: "Active", color: "green", icon: CheckCircle },
  cancelled: { label: "Cancelled", color: "gray", icon: XCircle },
}

export default function UserRequestsPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const { toast } = useToast()
  const [requests, setRequests] = useState<UserRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [formData, setFormData] = useState({
    fullName: "",
    staffId: "",
    email: "",
    department: "",
    jobTitle: "",
    employmentType: "",
    startDate: "",
    phone: "",
    requestedRole: "",
    approvalLimit: "",
    managerId: "",
  })
  const [managers, setManagers] = useState<Array<{ id: string; name: string; email: string }>>([])

  const fetchRequests = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch("/api/user-requests")
      if (response.ok) {
        const data = await response.json()
        setRequests(data)
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || "Failed to load user requests")
      }
    } catch (error) {
      console.error("Error fetching requests:", error)
      setError("Failed to load user requests")
    } finally {
      setLoading(false)
    }
  }

  const fetchManagers = async () => {
    try {
      const response = await fetch("/api/users")
      if (response.ok) {
        const data = await response.json()
        // Filter for managers/department heads
        const managerList = data
          .filter((u: any) => 
            u.role === "Operations Manager" || 
            u.role === "Finance Manager" || 
            u.role === "HR Manager" ||
            u.role === "Compliance Manager" ||
            u.role === "Logistics Officer" ||
            u.role === "System Admin" ||
            u.role === "Super Admin"
          )
          .map((u: any) => ({ id: u.id, name: u.name || u.email, email: u.email }))
        setManagers(managerList)
      }
    } catch (error) {
      console.error("Error fetching managers:", error)
    }
  }

  useEffect(() => {
    fetchRequests()
    fetchManagers()
  }, [])

  const handleCreate = async () => {
    try {
      const response = await fetch("/api/user-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          startDate: formData.startDate || undefined,
          approvalLimit: formData.approvalLimit || undefined,
          managerId: formData.managerId || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "User request created successfully",
        })
        setShowCreateDialog(false)
        setFormData({
          fullName: "",
          staffId: "",
          email: "",
          department: "",
          jobTitle: "",
          employmentType: "",
          startDate: "",
          phone: "",
          requestedRole: "",
          approvalLimit: "",
          managerId: "",
        })
        fetchRequests()
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to create request",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error creating request:", error)
      toast({
        title: "Error",
        description: "Failed to create request",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return <LoadingSkeleton.DetailPageSkeleton />
  }

  if (error) {
    return <ErrorState title="Failed to load requests" description={error} onRetry={fetchRequests} />
  }

  const columns = [
    { header: "Request #", accessor: "requestNumber" },
    { header: "Name", accessor: "fullName" },
    { header: "Email", accessor: "email" },
    { header: "Job Title", accessor: "jobTitle" },
    { header: "Role", accessor: "requestedRole" },
    { header: "Status", accessor: "status" },
    { header: "Created", accessor: "initiatedAt" },
  ]

  const tableData = requests.map((req) => ({
    ...req,
    status: <StatusBadge status={req.status} />,
    requestedRole: req.requestedRole.replace("-", " "),
    initiatedAt: new Date(req.initiatedAt).toLocaleDateString(),
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            User Onboarding Requests
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Manage staff onboarding and account creation requests
          </p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          New Staff Request
        </Button>
      </div>

      {requests.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No user requests"
          description="Create a new staff request to get started"
          action={{
            label: "Create Request",
            onClick: () => setShowCreateDialog(true),
          }}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>All Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <Table columns={columns} data={tableData} />
          </CardContent>
        </Card>
      )}

      {/* Create Request Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Staff Request</DialogTitle>
            <DialogDescription>
              Initiate a new user account request. This will go through the approval workflow.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="fullName">Full Name *</Label>
                <Input
                  id="fullName"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="staffId">Staff ID</Label>
                <Input
                  id="staffId"
                  value={formData.staffId}
                  onChange={(e) => setFormData({ ...formData, staffId: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="department">Department</Label>
                <Select
                  value={formData.department}
                  onValueChange={(value) => setFormData({ ...formData, department: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="operations">Operations</SelectItem>
                    <SelectItem value="trade-sales">Trade & Sales</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="compliance-legal">Compliance & Legal</SelectItem>
                    <SelectItem value="it-systems">IT Systems</SelectItem>
                    <SelectItem value="executive">Executive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="jobTitle">Job Title *</Label>
                <Input
                  id="jobTitle"
                  value={formData.jobTitle}
                  onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="employmentType">Employment Type</Label>
                <Select
                  value={formData.employmentType}
                  onValueChange={(value) => setFormData({ ...formData, employmentType: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="permanent">Permanent</SelectItem>
                    <SelectItem value="contract">Contract</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="startDate">Start Date</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="requestedRole">Requested Role *</Label>
                <Select
                  value={formData.requestedRole}
                  onValueChange={(value) => setFormData({ ...formData, requestedRole: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="HR Officer">HR Officer</SelectItem>
                    <SelectItem value="HR Manager">HR Manager</SelectItem>
                    <SelectItem value="Operations Officer">Operations Officer</SelectItem>
                    <SelectItem value="Operations Manager">Operations Manager</SelectItem>
                    <SelectItem value="Finance Officer">Finance Officer</SelectItem>
                    <SelectItem value="Finance Manager">Finance Manager</SelectItem>
                    <SelectItem value="Compliance Officer">Compliance Officer</SelectItem>
                    <SelectItem value="Compliance Manager">Compliance Manager</SelectItem>
                    <SelectItem value="Logistics Officer">Logistics Officer</SelectItem>
                    <SelectItem value="Warehouse Officer">Warehouse Officer</SelectItem>
                    <SelectItem value="Producer (Local Supplier)">Producer (Local Supplier)</SelectItem>
                    <SelectItem value="Foreign Buyer">Foreign Buyer</SelectItem>
                    <SelectItem value="Auditor (Read-only)">Auditor (Read-only)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="approvalLimit">Approval Limit ($)</Label>
                <Input
                  id="approvalLimit"
                  type="number"
                  value={formData.approvalLimit}
                  onChange={(e) => setFormData({ ...formData, approvalLimit: e.target.value })}
                  placeholder="Optional"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="managerId">Department Head / Manager</Label>
              <Select
                value={formData.managerId}
                onValueChange={(value) => setFormData({ ...formData, managerId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select manager" />
                </SelectTrigger>
                <SelectContent>
                  {managers.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name} ({m.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={!formData.fullName || !formData.email || !formData.jobTitle || !formData.requestedRole}>
              Create Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
