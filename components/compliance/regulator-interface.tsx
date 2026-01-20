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
import { Shield, CheckCircle2, XCircle, Eye, FileText } from "lucide-react"
import { StatusBadge } from "@/components/status-badge"

interface ExportPermit {
  permitId: string
  applicationNumber: string
  contractId: string
  contractNumber: string
  commodity: string
  quantity: number
  unit: string
  origin: string
  destination: string
  exporterName: string
  status: string
  applicationDate: string
  reviewDate?: string
  expiryDate?: string
  permitNumber?: string
  rejectionReason?: string
  documents: Array<{
    type: string
    status: string
  }>
}

interface RegulatorInterfaceProps {
  permits: ExportPermit[]
}

export function RegulatorInterface({ permits }: RegulatorInterfaceProps) {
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
    setPermitNumber(permit.permitNumber || "")
    setApprovalDialogOpen(true)
  }

  const handleApproval = async () => {
    if (!selectedPermit) return

    if (action === 'reject' && !comments.trim()) {
      toast({
        title: "Error",
        description: "Rejection reason is required",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      // This would call the government portal API to approve/reject
      const response = await fetch(`/api/integrations/government/permits/${selectedPermit.permitId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: action === 'approve' ? 'approve' : 'reject',
          permitNumber: action === 'approve' ? permitNumber || undefined : undefined,
          comments: comments || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: `Permit ${action === 'approve' ? 'approved' : 'rejected'} successfully`,
        })
        setApprovalDialogOpen(false)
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
    p.status === 'pending' || p.status === 'under-review'
  )

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/20 dark:text-green-400'
      case 'rejected':
        return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/20 dark:text-red-400'
      case 'under-review':
        return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400'
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200'
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Government Regulator Interface
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              <strong>Regulator Access:</strong> Read-only view with approval capabilities. You can review export permits and approve or reject them based on compliance requirements.
            </p>
          </div>

          {/* Summary */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
              <p className="text-sm text-amber-600 dark:text-amber-400 mb-1">Pending Review</p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">
                {pendingPermits.length}
              </p>
            </div>
            <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
              <p className="text-sm text-green-600 dark:text-green-400 mb-1">Approved</p>
              <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                {permits.filter(p => p.status === 'approved').length}
              </p>
            </div>
            <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
              <p className="text-sm text-red-600 dark:text-red-400 mb-1">Rejected</p>
              <p className="text-2xl font-bold text-red-700 dark:text-red-300">
                {permits.filter(p => p.status === 'rejected').length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total</p>
              <p className="text-2xl font-bold">{permits.length}</p>
            </div>
          </div>

          {/* Permits Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Application #</TableHead>
                <TableHead>Contract</TableHead>
                <TableHead>Exporter</TableHead>
                <TableHead>Commodity</TableHead>
                <TableHead>Destination</TableHead>
                <TableHead>Application Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Documents</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {permits.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-slate-500">
                    No export permits found
                  </TableCell>
                </TableRow>
              ) : (
                permits.map((permit) => (
                  <TableRow 
                    key={permit.permitId}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <TableCell className="font-medium">{permit.applicationNumber}</TableCell>
                    <TableCell>
                      <Button
                        variant="link"
                        className="p-0 h-auto"
                        onClick={() => router.push(`/contracts/${permit.contractId}`)}
                      >
                        {permit.contractNumber}
                      </Button>
                    </TableCell>
                    <TableCell>{permit.exporterName}</TableCell>
                    <TableCell>
                      {permit.commodity}
                      <span className="text-sm text-slate-500 ml-1">
                        ({permit.quantity} {permit.unit})
                      </span>
                    </TableCell>
                    <TableCell>{permit.destination}</TableCell>
                    <TableCell>
                      {new Date(permit.applicationDate).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={getStatusColor(permit.status)}>
                        {permit.status.replace('-', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {permit.documents.map((doc, idx) => (
                          <Badge key={idx} variant="outline" className="text-xs">
                            {doc.type.replace('-', ' ')}
                            {doc.status === 'verified' && ' ✓'}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => router.push(`/contracts/${permit.contractId}`)}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          View
                        </Button>
                        {(permit.status === 'pending' || permit.status === 'under-review') && (
                          <>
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
                          </>
                        )}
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
              {selectedPermit && (
                <>Application: {selectedPermit.applicationNumber} • {selectedPermit.commodity}</>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedPermit && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-md">
                <h4 className="font-semibold mb-2">Permit Application Details</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Exporter:</span>
                    <span className="ml-2 font-medium">{selectedPermit.exporterName}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Commodity:</span>
                    <span className="ml-2 font-medium">{selectedPermit.commodity}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Quantity:</span>
                    <span className="ml-2 font-medium">
                      {selectedPermit.quantity} {selectedPermit.unit}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Destination:</span>
                    <span className="ml-2 font-medium">{selectedPermit.destination}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Origin:</span>
                    <span className="ml-2 font-medium">{selectedPermit.origin}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Application Date:</span>
                    <span className="ml-2 font-medium">
                      {new Date(selectedPermit.applicationDate).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-2">Required Documents</h4>
                <div className="space-y-2">
                  {selectedPermit.documents.map((doc, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-800 rounded">
                      <span className="text-sm">{doc.type.replace('-', ' ')}</span>
                      <Badge variant={doc.status === 'verified' ? 'default' : 'secondary'}>
                        {doc.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              {action === 'approve' && (
                <div>
                  <Label htmlFor="permitNumber">Official Permit Number *</Label>
                  <Input
                    id="permitNumber"
                    value={permitNumber}
                    onChange={(e) => setPermitNumber(e.target.value)}
                    placeholder="Enter official permit number"
                    className="mt-1"
                  />
                  <p className="text-sm text-slate-500 mt-1">
                    This will be the official permit number issued by the regulatory authority
                  </p>
                </div>
              )}

              <div>
                <Label htmlFor="regulator-comments">
                  Regulatory Comments {action === 'reject' && '*'}
                </Label>
                <Textarea
                  id="regulator-comments"
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder={
                    action === 'approve'
                      ? "Add any regulatory notes or conditions..."
                      : "Please provide a detailed reason for rejection based on compliance requirements..."
                  }
                  className="mt-1"
                  rows={4}
                  required={action === 'reject'}
                />
              </div>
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
