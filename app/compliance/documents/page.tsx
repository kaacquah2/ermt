"use client"

import { useState, useEffect } from "react"
import { EnhancedTable } from "@/components/enhanced-table"
import { StatusBadge } from "@/components/status-badge"
import { DocumentUploadDialog } from "@/components/document-upload-dialog"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"

interface Document {
  id: string
  type: string
  number: string | null
  title: string | null
  fileName: string | null
  fileSize: number | null
  contractId: string | null
  shipmentId: string | null
  issueDate: string | null
  status: string
  uploadedBy: string
  hasFile: boolean
  downloadUrl?: string
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const { toast } = useToast()

  const fetchDocuments = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/documents")
      if (response.ok) {
        const data = await response.json()
        setDocuments(data)
      } else {
        toast({
          title: "Error",
          description: "Failed to load documents",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching documents:", error)
      toast({
        title: "Error",
        description: "Failed to load documents",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDocuments()
  }, [])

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

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Compliance Documents</h1>
          <p className="text-slate-600 mt-1">Manage export documentation and approvals</p>
        </div>
        <Button onClick={() => setUploadDialogOpen(true)}>
          + Upload Document
        </Button>
      </div>

      {loading ? (
        <div className="p-6 text-center text-slate-600">Loading documents...</div>
      ) : (
        <EnhancedTable
          columns={[
            {
              header: "Document Type",
              accessor: "type",
              render: (v) => <span className="capitalize">{v?.replace("-", " ")}</span>,
              sortable: true,
              filterable: true,
            },
            { header: "Document #", accessor: "number", render: (v) => v || "-", sortable: true },
            { header: "Title", accessor: "title", render: (v) => v || "-", sortable: true },
            { header: "File Name", accessor: "fileName", render: (v) => v || "-" },
            {
              header: "Issue Date",
              accessor: "issueDate",
              render: (v) => (v ? new Date(v).toLocaleDateString() : "-"),
              sortable: true,
            },
            {
              header: "Status",
              accessor: "status",
              render: (v) => <StatusBadge status={v} />,
              sortable: true,
              filterable: true,
              filterType: "select",
              filterOptions: [
                { label: "Draft", value: "draft" },
                { label: "Verified", value: "verified" },
                { label: "Rejected", value: "rejected" },
              ],
            },
            {
              header: "Actions",
              accessor: "id",
              sortable: false,
              render: (id, row) => (
                <div className="flex gap-2">
                  {row.hasFile && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDownload(id, row.fileName)
                      }}
                    >
                      Download
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
          data={documents}
          searchable={true}
          searchPlaceholder="Search documents..."
          pagination={true}
          pageSize={10}
          exportFilename="documents"
        />
      )}

      <DocumentUploadDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        onSuccess={fetchDocuments}
      />

      {/* Document Checklist */}
      <div className="bg-white rounded-lg border border-slate-200 p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Required Documents Checklist</h3>
        <div className="space-y-3">
          {[
            { doc: "Bill of Lading", required: true, completed: true },
            { doc: "Certificate of Origin", required: true, completed: true },
            { doc: "Commercial Invoice", required: true, completed: true },
            { doc: "Packing List", required: true, completed: false },
            { doc: "Export Permit", required: true, completed: true },
            { doc: "Quality Certificate", required: false, completed: true },
          ].map((item) => (
            <div key={item.doc} className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className={`text-xl ${item.completed ? "✅" : item.required ? "⚠️" : "⭕"}`} />
                <span className="text-slate-700">{item.doc}</span>
              </div>
              {item.required && <span className="text-xs text-red-600">Required</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
