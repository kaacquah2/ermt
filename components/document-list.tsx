"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { DocumentVerificationDialog } from "@/components/document-verification-dialog"
import { Download, FileText, CheckCircle, XCircle } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { useSession } from "next-auth/react"
import { hasPermission } from "@/lib/rbac"

interface Document {
  id: string
  type: string
  number: string | null
  title: string | null
  fileName: string | null
  fileSize: number | null
  issueDate: string | null
  status: string
  hasFile: boolean
}

interface DocumentListProps {
  contractId?: string
  shipmentId?: string
  showUpload?: boolean
  onUploadClick?: () => void
}

export function DocumentList({ contractId, shipmentId, showUpload = false, onUploadClick }: DocumentListProps) {
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [verificationDialogOpen, setVerificationDialogOpen] = useState(false)
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null)
  const { toast } = useToast()
  const { data: session } = useSession()
  const userRole = (session?.user?.role || "producer") as any
  const canVerify = hasPermission(userRole, "verify-document")

  useEffect(() => {
    fetchDocuments()
  }, [contractId, shipmentId])

  const fetchDocuments = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (contractId) params.append("contractId", contractId)
      if (shipmentId) params.append("shipmentId", shipmentId)

      const response = await fetch(`/api/documents?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        setDocuments(data)
      }
    } catch (error) {
      console.error("Error fetching documents:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = async (documentId: string, fileName: string | null) => {
    try {
      const response = await fetch(`/api/documents/${documentId}/download`)
      if (!response.ok) {
        throw new Error("Failed to download document")
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = fileName || `document-${documentId}`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      console.error("Download error:", error)
      toast({
        title: "Download Failed",
        description: "Failed to download document",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return <div className="text-sm text-slate-600">Loading documents...</div>
  }

  if (documents.length === 0 && !showUpload) {
    return <div className="text-sm text-slate-500">No documents uploaded</div>
  }

  return (
    <div className="space-y-2">
      {showUpload && onUploadClick && (
        <Button variant="outline" size="sm" onClick={onUploadClick} className="mb-2">
          <FileText className="h-4 w-4 mr-2" />
          Upload Document
        </Button>
      )}
      {documents.length === 0 ? (
        <div className="text-sm text-slate-500">No documents uploaded</div>
      ) : (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between p-2 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-slate-400 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {doc.title || doc.fileName || "Untitled Document"}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="capitalize">{doc.type?.replace("-", " ")}</span>
                      {doc.number && <span>• {doc.number}</span>}
                      {doc.fileSize && <span>• {(doc.fileSize / 1024).toFixed(2)} KB</span>}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 ml-2">
                <StatusBadge status={doc.status} />
                {doc.hasFile && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDownload(doc.id, doc.fileName)}
                    className="h-8 w-8 p-0"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                )}
                {canVerify && doc.status !== "verified" && doc.status !== "rejected" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedDocument(doc)
                      setVerificationDialogOpen(true)
                    }}
                    className="h-8 w-8 p-0"
                    title="Verify Document"
                  >
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedDocument && (
        <DocumentVerificationDialog
          open={verificationDialogOpen}
          onOpenChange={setVerificationDialogOpen}
          documentId={selectedDocument.id}
          currentStatus={selectedDocument.status}
          onSuccess={() => {
            fetchDocuments()
            setSelectedDocument(null)
          }}
        />
      )}
    </div>
  )
}
