"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { FileCheck, CheckCircle2, XCircle, Clock, ExternalLink } from "lucide-react"
import { StatusBadge } from "@/components/status-badge"

interface ExportPermit {
  documentId: string
  documentNumber: string | null
  documentTitle: string | null
  contractId: string | null
  contractNumber: string | null
  commodity: string | null
  quantity: string | null
  unit: string | null
  destination: string | null
  totalValue: string | null
  issueDate: string | null
  expiryDate: string | null
  status: string
  issuedBy: string | null
  verifiedBy: string | null
  verifiedAt: string | null
  governmentStatus?: string
  governmentPermitNumber?: string
  applicationDate?: string
  reviewDate?: string
  rejectionReason?: string
}

interface ExportPermitApprovalProps {
  permits: ExportPermit[]
  summary: {
    total: number
    pending: number
    verified: number
    rejected: number
  }
}

export function ExportPermitApproval({ permits, summary }: ExportPermitApprovalProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [approvalDialogOpen, setApprovalDialogOpen] = useState(false)
  const [selectedPermit, setSelectedPermit] = useState<ExportPermit | null>(null)
  const [action, setAction] = useState<'approve' | 'reject'>('approve')
  const [comments, setComments] = useState("")
  const [permitNumber, setPermitNumber] = useState("")
  const [loading, setLoading] = useState(false)

  const openApprovalDialog = (permit: ExportPermit, actionType: 'approve' | 'reject') => {
    setSelectedPermit(permit)
    setAction(actionType)
    setComments("")
    setPermitNumber(permit.documentNumber || "")
    setApprovalDialogOpen(true)
  }

  const handleApproval = async () => {
    if (!selectedPermit) return

    if (action === 'reject' && !comments.trim()) {
      toast({
        title: "Error",
        description: "Comments are required when rejecting a permit",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/compliance/permits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          permitId: selectedPermit.documentId,
          action: action === 'approve' ? 'approve' : 'reject',
          comments: comments || undefined,
          permitNumber: action === 'approve' ? permitNumber || undefined : undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: `Permit ${action === 'approve' ? 'approved' : 'rejected'} successfully`,
        })
        setApprovalDialogOpen(false)
        // Refresh the page data
        window.location.reload()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to process approval")
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to process permit approval",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const pendingPermits = permits.filter(p => 
    p.status === 'draft' || p.status === 'pending' || !p.verifiedBy
  )

  const isExpired = (expiryDate: string | null) => {
    if (!expiryDate) return false
    return new Date(expiryDate) < new Date()
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileCheck className="h-5 w-5" />
            Export Permit Approvals
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Summary */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
              <p className="text-sm text-amber-600 dark:text-amber-400 mb-1">Pending</p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{summary.pending}</p>
            </div>
            <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
              <p className="text-sm text-green-600 dark:text-green-400 mb-1">Approved</p>
              <p className="text-2xl font-bold text-green-700 dark:text-green-300">{summary.verified}</p>
            </div>
            <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
              <p className="text-sm text-red-600 dark:text-red-400 mb-1">Rejected</p>
              <p className="text-2xl font-bold text-red-700 dark:text-red-300">{summary.rejected}</p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total</p>
              <p className="text-2xl font-bold">{summary.total}</p>
            </div>
          </div>

          {/* Permits Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Permit #</TableHead>
                <TableHead>Contract</TableHead>
                <TableHead>Commodity</TableHead>
                <TableHead>Destination</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Expiry Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Government</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingPermits.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-slate-500">
                    No pending permits requiring approval
                  </TableCell>
                </TableRow>
              ) : (
                pendingPermits.map((permit) => (
                  <TableRow 
                    key={permit.documentId}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800 ${
                      isExpired(permit.expiryDate) ? 'bg-red-50/50 dark:bg-red-900/10' : ''
                    }`}
                  >
                    <TableCell className="font-medium">
                      {permit.documentNumber || permit.documentId.slice(0, 8)}
                    </TableCell>
                    <TableCell>
                      {permit.contractNumber ? (
                        <Button
                          variant="link"
                          className="p-0 h-auto"
                          onClick={() => router.push(`/contracts/${permit.contractId}`)}
                        >
                          {permit.contractNumber}
                        </Button>
                      ) : (
                        <span className="text-slate-400">N/A</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {permit.commodity || '-'}
                      {permit.quantity && permit.unit && (
                        <span className="text-sm text-slate-500 ml-1">
                          ({permit.quantity} {permit.unit})
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{permit.destination || '-'}</TableCell>
                    <TableCell>
                      {permit.issueDate ? new Date(permit.issueDate).toLocaleDateString() : '-'}
                    </TableCell>
                    <TableCell>
                      {permit.expiryDate ? (
                        <span className={isExpired(permit.expiryDate) ? 'text-red-600 font-semibold' : ''}>
                          {new Date(permit.expiryDate).toLocaleDateString()}
                          {isExpired(permit.expiryDate) && ' (Expired)'}
                        </span>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={permit.status} />
                    </TableCell>
                    <TableCell>
                      {permit.governmentStatus ? (
                        <div className="flex items-center gap-1">
                          <Badge variant="outline">{permit.governmentStatus}</Badge>
                          {permit.governmentPermitNumber && (
                            <span className="text-xs text-slate-500">
                              #{permit.governmentPermitNumber}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-sm">Not synced</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => router.push(`/contracts/${permit.contractId}`)}
                        >
                          View Contract
                        </Button>
                        <Button
                          variant="success"
                          size="sm"
                          onClick={() => openApprovalDialog(permit, 'approve')}
                        >
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => openApprovalDialog(permit, 'reject')}
                        >
                          <XCircle className="h-4 w-4 mr-1" />
                          Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Approval Dialog */}
      <Dialog open={approvalDialogOpen} onOpenChange={setApprovalDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {action === 'approve' ? 'Approve Export Permit' : 'Reject Export Permit'}
            </DialogTitle>
            <DialogDescription>
              {selectedPermit?.contractNumber && (
                <>Contract: {selectedPermit.contractNumber} • {selectedPermit.commodity}</>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedPermit && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-md">
                <h4 className="font-semibold mb-2">Permit Details</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Commodity:</span>
                    <span className="ml-2 font-medium">{selectedPermit.commodity || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Destination:</span>
                    <span className="ml-2 font-medium">{selectedPermit.destination || 'N/A'}</span>
                  </div>
                  {selectedPermit.quantity && (
                    <div>
                      <span className="text-slate-600 dark:text-slate-400">Quantity:</span>
                      <span className="ml-2 font-medium">
                        {selectedPermit.quantity} {selectedPermit.unit}
                      </span>
                    </div>
                  )}
                  {selectedPermit.totalValue && (
                    <div>
                      <span className="text-slate-600 dark:text-slate-400">Value:</span>
                      <span className="ml-2 font-medium">
                        ${Number(selectedPermit.totalValue).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {action === 'approve' && (
                <div>
                  <Label htmlFor="permitNumber">Permit Number *</Label>
                  <Input
                    id="permitNumber"
                    value={permitNumber}
                    onChange={(e) => setPermitNumber(e.target.value)}
                    placeholder="Enter official permit number"
                    className="mt-1"
                  />
                  <p className="text-sm text-slate-500 mt-1">
                    This will be the official permit number issued for this export
                  </p>
                </div>
              )}

              <div>
                <Label htmlFor="comments">
                  Comments {action === 'reject' && '*'}
                </Label>
                <Textarea
                  id="comments"
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder={
                    action === 'approve'
                      ? "Add any notes about this approval..."
                      : "Please provide a reason for rejection..."
                  }
                  className="mt-1"
                  rows={4}
                  required={action === 'reject'}
                />
              </div>

              {selectedPermit.governmentStatus && (
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-md border border-blue-200 dark:border-blue-800">
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    <strong>Government Portal Status:</strong> {selectedPermit.governmentStatus}
                    {selectedPermit.governmentPermitNumber && (
                      <> • Permit #: {selectedPermit.governmentPermitNumber}</>
                    )}
                  </p>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setApprovalDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleApproval}
              disabled={loading || (action === 'approve' && !permitNumber.trim()) || (action === 'reject' && !comments.trim())}
              variant={action === 'approve' ? 'default' : 'destructive'}
            >
              {loading ? "Processing..." : action === 'approve' ? "Approve Permit" : "Reject Permit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
