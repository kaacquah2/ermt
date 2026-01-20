"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { Shield, CheckCircle2, XCircle, Eye, Download, AlertTriangle, Clock } from "lucide-react"
import { StatusBadge } from "@/components/status-badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface Certificate {
  documentId: string
  documentNumber: string | null
  documentTitle: string | null
  documentType: string
  contractId: string | null
  contractNumber: string | null
  commodity: string | null
  producerId: string | null
  producerName: string | null
  issueDate: string | null
  expiryDate: string | null
  status: string
  issuedBy: string | null
  verifiedBy: string | null
  verifiedAt: string | null
  createdAt: string
}

interface RegulatorCertificateApprovalProps {
  certificates: Certificate[]
  summary: {
    total: number
    pending: number
    verified: number
    rejected: number
    expired: number
    byType: Record<string, {
      type: string
      total: number
      pending: number
      verified: number
      rejected: number
      expired: number
    }>
  }
}

export function RegulatorCertificateApproval({ certificates, summary }: RegulatorCertificateApprovalProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [approvalDialogOpen, setApprovalDialogOpen] = useState(false)
  const [selectedCertificate, setSelectedCertificate] = useState<Certificate | null>(null)
  const [action, setAction] = useState<'approve' | 'reject'>('approve')
  const [comments, setComments] = useState("")
  const [loading, setLoading] = useState(false)

  const openApprovalDialog = (certificate: Certificate, actionType: 'approve' | 'reject') => {
    setSelectedCertificate(certificate)
    setAction(actionType)
    setComments("")
    setApprovalDialogOpen(true)
  }

  const handleApproval = async () => {
    if (!selectedCertificate) return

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
      const response = await fetch(`/api/compliance/regulator-certificates/${selectedCertificate.documentId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: action === 'approve' ? 'approve' : 'reject',
          comments: comments || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: `Certificate ${action === 'approve' ? 'approved' : 'rejected'} successfully`,
        })
        setApprovalDialogOpen(false)
        window.location.reload()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to process certificate approval")
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to process certificate approval",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = async (documentId: string) => {
    try {
      const response = await fetch(`/api/documents/${documentId}/download`)
      if (!response.ok) throw new Error("Failed to download")
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `certificate-${documentId}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to download certificate",
        variant: "destructive",
      })
    }
  }

  const getCertificateTypeLabel = (type: string) => {
    return type.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
  }

  const isExpired = (expiryDate: string | null) => {
    if (!expiryDate) return false
    return new Date(expiryDate) < new Date()
  }

  const isExpiringSoon = (expiryDate: string | null) => {
    if (!expiryDate) return false
    const daysUntilExpiry = Math.ceil((new Date(expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    return daysUntilExpiry > 0 && daysUntilExpiry <= 30
  }

  const pendingCertificates = certificates.filter(c => 
    c.status === 'draft' || c.status === 'pending' || !c.verifiedBy
  )

  const certificatesByType = {
    'certificate-of-origin': certificates.filter(c => c.documentType === 'certificate-of-origin'),
    'quality-certificate': certificates.filter(c => c.documentType === 'quality-certificate'),
    'safety-certificate': certificates.filter(c => c.documentType === 'safety-certificate'),
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Certificate Approval Interface
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              <strong>Regulator Access:</strong> Review and approve/reject certificates for export compliance. All actions are logged for audit purposes.
            </p>
          </div>

          {/* Summary */}
          <div className="grid grid-cols-5 gap-4 mb-6">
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
            <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
              <p className="text-sm text-orange-600 dark:text-orange-400 mb-1">Expired</p>
              <p className="text-2xl font-bold text-orange-700 dark:text-orange-300">{summary.expired}</p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total</p>
              <p className="text-2xl font-bold">{summary.total}</p>
            </div>
          </div>

          {/* Certificate Types Tabs */}
          <Tabs defaultValue="all" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="all">
                All ({certificates.length})
              </TabsTrigger>
              <TabsTrigger value="certificate-of-origin">
                Origin ({certificatesByType['certificate-of-origin'].length})
              </TabsTrigger>
              <TabsTrigger value="quality-certificate">
                Quality ({certificatesByType['quality-certificate'].length})
              </TabsTrigger>
              <TabsTrigger value="safety-certificate">
                Safety ({certificatesByType['safety-certificate'].length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="mt-4">
              <CertificateTable
                certificates={pendingCertificates}
                onApprove={(c) => openApprovalDialog(c, 'approve')}
                onReject={(c) => openApprovalDialog(c, 'reject')}
                onDownload={handleDownload}
                onViewContract={(id) => router.push(`/contracts/${id}`)}
                isExpired={isExpired}
                isExpiringSoon={isExpiringSoon}
                getCertificateTypeLabel={getCertificateTypeLabel}
              />
            </TabsContent>
            <TabsContent value="certificate-of-origin" className="mt-4">
              <CertificateTable
                certificates={certificatesByType['certificate-of-origin'].filter(c => 
                  c.status === 'draft' || c.status === 'pending' || !c.verifiedBy
                )}
                onApprove={(c) => openApprovalDialog(c, 'approve')}
                onReject={(c) => openApprovalDialog(c, 'reject')}
                onDownload={handleDownload}
                onViewContract={(id) => router.push(`/contracts/${id}`)}
                isExpired={isExpired}
                isExpiringSoon={isExpiringSoon}
                getCertificateTypeLabel={getCertificateTypeLabel}
              />
            </TabsContent>
            <TabsContent value="quality-certificate" className="mt-4">
              <CertificateTable
                certificates={certificatesByType['quality-certificate'].filter(c => 
                  c.status === 'draft' || c.status === 'pending' || !c.verifiedBy
                )}
                onApprove={(c) => openApprovalDialog(c, 'approve')}
                onReject={(c) => openApprovalDialog(c, 'reject')}
                onDownload={handleDownload}
                onViewContract={(id) => router.push(`/contracts/${id}`)}
                isExpired={isExpired}
                isExpiringSoon={isExpiringSoon}
                getCertificateTypeLabel={getCertificateTypeLabel}
              />
            </TabsContent>
            <TabsContent value="safety-certificate" className="mt-4">
              <CertificateTable
                certificates={certificatesByType['safety-certificate'].filter(c => 
                  c.status === 'draft' || c.status === 'pending' || !c.verifiedBy
                )}
                onApprove={(c) => openApprovalDialog(c, 'approve')}
                onReject={(c) => openApprovalDialog(c, 'reject')}
                onDownload={handleDownload}
                onViewContract={(id) => router.push(`/contracts/${id}`)}
                isExpired={isExpired}
                isExpiringSoon={isExpiringSoon}
                getCertificateTypeLabel={getCertificateTypeLabel}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Approval Dialog */}
      <Dialog open={approvalDialogOpen} onOpenChange={setApprovalDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {action === 'approve' ? 'Approve Certificate' : 'Reject Certificate'}
            </DialogTitle>
            <DialogDescription>
              {selectedCertificate && (
                <>
                  {getCertificateTypeLabel(selectedCertificate.documentType)} • 
                  {selectedCertificate.contractNumber && ` Contract: ${selectedCertificate.contractNumber}`}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedCertificate && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-md">
                <h4 className="font-semibold mb-2">Certificate Details</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Type:</span>
                    <span className="ml-2 font-medium">
                      {getCertificateTypeLabel(selectedCertificate.documentType)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Number:</span>
                    <span className="ml-2 font-medium">
                      {selectedCertificate.documentNumber || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Producer:</span>
                    <span className="ml-2 font-medium">
                      {selectedCertificate.producerName || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Commodity:</span>
                    <span className="ml-2 font-medium">
                      {selectedCertificate.commodity || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Issue Date:</span>
                    <span className="ml-2 font-medium">
                      {selectedCertificate.issueDate 
                        ? new Date(selectedCertificate.issueDate).toLocaleDateString()
                        : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Expiry Date:</span>
                    <span className={`ml-2 font-medium ${
                      isExpired(selectedCertificate.expiryDate) ? 'text-red-600' :
                      isExpiringSoon(selectedCertificate.expiryDate) ? 'text-amber-600' : ''
                    }`}>
                      {selectedCertificate.expiryDate 
                        ? new Date(selectedCertificate.expiryDate).toLocaleDateString()
                        : 'N/A'}
                      {isExpired(selectedCertificate.expiryDate) && ' (Expired)'}
                      {isExpiringSoon(selectedCertificate.expiryDate) && ' (Expiring Soon)'}
                    </span>
                  </div>
                  {selectedCertificate.issuedBy && (
                    <div>
                      <span className="text-slate-600 dark:text-slate-400">Issued By:</span>
                      <span className="ml-2 font-medium">{selectedCertificate.issuedBy}</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="regulator-cert-comments">
                  Regulatory Comments {action === 'reject' && '*'}
                </Label>
                <Textarea
                  id="regulator-cert-comments"
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder={
                    action === 'approve'
                      ? "Add regulatory approval notes or conditions..."
                      : "Please provide a detailed reason for rejection based on compliance requirements..."
                  }
                  className="mt-1"
                  rows={4}
                  required={action === 'reject'}
                />
              </div>

              {isExpired(selectedCertificate.expiryDate) && (
                <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-md border border-red-200 dark:border-red-800">
                  <p className="text-sm text-red-800 dark:text-red-200 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    <strong>Warning:</strong> This certificate has expired. Please verify if it can still be accepted.
                  </p>
                </div>
              )}

              {isExpiringSoon(selectedCertificate.expiryDate) && !isExpired(selectedCertificate.expiryDate) && (
                <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-md border border-amber-200 dark:border-amber-800">
                  <p className="text-sm text-amber-800 dark:text-amber-200 flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    <strong>Note:</strong> This certificate is expiring within 30 days.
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
              disabled={loading || (action === 'reject' && !comments.trim())}
              variant={action === 'approve' ? 'default' : 'destructive'}
            >
              {loading ? "Processing..." : action === 'approve' ? "Approve Certificate" : "Reject Certificate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function CertificateTable({
  certificates,
  onApprove,
  onReject,
  onDownload,
  onViewContract,
  isExpired,
  isExpiringSoon,
  getCertificateTypeLabel,
}: {
  certificates: Certificate[]
  onApprove: (cert: Certificate) => void
  onReject: (cert: Certificate) => void
  onDownload: (id: string) => void
  onViewContract: (id: string) => void
  isExpired: (expiryDate: string | null) => boolean
  isExpiringSoon: (expiryDate: string | null) => boolean
  getCertificateTypeLabel: (type: string) => string
}) {
  if (certificates.length === 0) {
    return (
      <div className="text-center py-8 text-slate-500">
        <p>No certificates requiring approval</p>
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Certificate #</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Contract</TableHead>
          <TableHead>Producer</TableHead>
          <TableHead>Commodity</TableHead>
          <TableHead>Issue Date</TableHead>
          <TableHead>Expiry Date</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {certificates.map((cert) => (
          <TableRow 
            key={cert.documentId}
            className={`hover:bg-slate-50 dark:hover:bg-slate-800 ${
              isExpired(cert.expiryDate) ? 'bg-red-50/50 dark:bg-red-900/10' :
              isExpiringSoon(cert.expiryDate) ? 'bg-amber-50/50 dark:bg-amber-900/10' : ''
            }`}
          >
            <TableCell className="font-medium">
              {cert.documentNumber || cert.documentId.slice(0, 8)}
            </TableCell>
            <TableCell>
              <Badge variant="outline">
                {getCertificateTypeLabel(cert.documentType)}
              </Badge>
            </TableCell>
            <TableCell>
              {cert.contractNumber ? (
                <Button
                  variant="link"
                  className="p-0 h-auto"
                  onClick={() => onViewContract(cert.contractId!)}
                >
                  {cert.contractNumber}
                </Button>
              ) : (
                <span className="text-slate-400">N/A</span>
              )}
            </TableCell>
            <TableCell>{cert.producerName || '-'}</TableCell>
            <TableCell>{cert.commodity || '-'}</TableCell>
            <TableCell>
              {cert.issueDate ? new Date(cert.issueDate).toLocaleDateString() : '-'}
            </TableCell>
            <TableCell>
              {cert.expiryDate ? (
                <div className="flex items-center gap-1">
                  {isExpired(cert.expiryDate) && <AlertTriangle className="h-4 w-4 text-red-600" />}
                  {isExpiringSoon(cert.expiryDate) && !isExpired(cert.expiryDate) && (
                    <Clock className="h-4 w-4 text-amber-600" />
                  )}
                  <span className={isExpired(cert.expiryDate) ? 'text-red-600 font-semibold' : ''}>
                    {new Date(cert.expiryDate).toLocaleDateString()}
                  </span>
                </div>
              ) : (
                '-'
              )}
            </TableCell>
            <TableCell>
              <StatusBadge status={cert.status} />
            </TableCell>
            <TableCell className="text-right">
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onDownload(cert.documentId)}
                >
                  <Download className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onViewContract(cert.contractId!)}
                >
                  <Eye className="h-4 w-4" />
                </Button>
                <Button
                  variant="success"
                  size="sm"
                  onClick={() => onApprove(cert)}
                >
                  <CheckCircle2 className="h-4 w-4 mr-1" />
                  Approve
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onReject(cert)}
                >
                  <XCircle className="h-4 w-4 mr-1" />
                  Reject
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
