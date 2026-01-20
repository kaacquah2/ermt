"use client"

import { Progress } from "@/components/ui/progress"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CheckCircle2, Clock, XCircle } from "lucide-react"

interface Approval {
  id: string
  department: string
  status: "pending" | "approved" | "rejected" | "requires-changes"
  comments?: string | null
  approverName?: string | null
  approvedAt?: string | null
}

interface WorkflowProgressIndicatorProps {
  approvals: Approval[]
  title?: string
}

export function WorkflowProgressIndicator({
  approvals,
  title = "Approval Progress",
}: WorkflowProgressIndicatorProps) {
  const total = approvals.length
  const approved = approvals.filter((a) => a.status === "approved").length
  const rejected = approvals.filter((a) => a.status === "rejected").length
  const pending = approvals.filter((a) => a.status === "pending").length

  const progressPercentage = total > 0 ? (approved / total) * 100 : 0

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "approved":
        return <CheckCircle2 className="h-4 w-4 text-green-600" />
      case "rejected":
        return <XCircle className="h-4 w-4 text-red-600" />
      case "pending":
        return <Clock className="h-4 w-4 text-amber-600" />
      default:
        return null
    }
  }

  const getOverallStatus = () => {
    if (rejected > 0) return "rejected"
    if (pending > 0) return "pending"
    if (approved === total && total > 0) return "approved"
    return "pending"
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600">Overall Progress</span>
            <span className="font-medium">
              {approved}/{total} Approved
            </span>
          </div>
          <Progress value={progressPercentage} className="h-2" />
          <div className="flex items-center gap-2">
            <StatusBadge status={getOverallStatus()} />
            {rejected > 0 && (
              <span className="text-sm text-red-600">
                {rejected} {rejected === 1 ? "rejection" : "rejections"}
              </span>
            )}
          </div>
        </div>

        {/* Approval List */}
        {approvals.length > 0 && (
          <div className="space-y-3 pt-2 border-t">
            <p className="text-sm font-medium text-slate-700">Department Approvals</p>
            <div className="space-y-2">
              {approvals.map((approval) => (
                <div
                  key={approval.id}
                  className="flex items-center justify-between p-2 rounded-md bg-slate-50"
                >
                  <div className="flex items-center gap-2">
                    {getStatusIcon(approval.status)}
                    <span className="text-sm font-medium capitalize">
                      {approval.department}
                    </span>
                  </div>
                  <StatusBadge status={approval.status} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t">
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">{approved}</div>
            <div className="text-xs text-slate-600">Approved</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-amber-600">{pending}</div>
            <div className="text-xs text-slate-600">Pending</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-600">{rejected}</div>
            <div className="text-xs text-slate-600">Rejected</div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
