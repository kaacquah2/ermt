"use client"

import { Progress } from "@/components/ui/progress"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface ContractProgressProps {
  contract: {
    id: string
    contractNumber: string
    status: string
    approvals?: Array<{
      department: string
      status: string
    }>
  }
}

export function ContractProgress({ contract }: ContractProgressProps) {
  // Calculate progress based on status
  const getProgress = () => {
    switch (contract.status) {
      case "draft":
        return 10
      case "pending":
        return 30
      case "active":
        return 60
      case "shipped":
        return 80
      case "completed":
        return 100
      case "cancelled":
        return 0
      default:
        return 0
    }
  }

  // Calculate approval progress
  const getApprovalProgress = () => {
    if (!contract.approvals || contract.approvals.length === 0) {
      return 0
    }
    const approved = contract.approvals.filter((a) => a.status === "approved").length
    return (approved / contract.approvals.length) * 100
  }

  const overallProgress = getProgress()
  const approvalProgress = getApprovalProgress()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Contract Progress</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="flex justify-between text-sm mb-2">
            <span className="text-slate-600">Overall Status</span>
            <span className="font-medium">{overallProgress}%</span>
          </div>
          <Progress value={overallProgress} className="h-2" />
        </div>
        {contract.approvals && contract.approvals.length > 0 && (
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-slate-600">Approvals</span>
              <span className="font-medium">{Math.round(approvalProgress)}%</span>
            </div>
            <Progress value={approvalProgress} className="h-2" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
