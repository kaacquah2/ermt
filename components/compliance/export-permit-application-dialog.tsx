"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { Loader2, FileText, CheckCircle2 } from "lucide-react"
import { DocumentList } from "@/components/document-list"

interface ExportPermitApplicationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  contractId: string
  contractNumber: string
  commodity: string
  quantity: string
  unit: string
  origin: string
  destination: string
  onSuccess?: () => void
}

export function ExportPermitApplicationDialog({
  open,
  onOpenChange,
  contractId,
  contractNumber,
  commodity,
  quantity,
  unit,
  origin,
  destination,
  onSuccess,
}: ExportPermitApplicationDialogProps) {
  const [submitting, setSubmitting] = useState(false)
  const [documents, setDocuments] = useState<Array<{ id: string; type: string; title: string }>>([])
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([])
  const [exporterName, setExporterName] = useState("")
  const [exporterId, setExporterId] = useState("")
  const [notes, setNotes] = useState("")
  const { toast } = useToast()

  useEffect(() => {
    if (open && contractId) {
      fetchDocuments()
    }
  }, [open, contractId])

  const fetchDocuments = async () => {
    try {
      const response = await fetch(`/api/documents?contractId=${contractId}`)
      if (response.ok) {
        const docs = await response.json()
        setDocuments(docs.filter((doc: any) => 
          doc.type === 'export-permit' || 
          doc.type === 'certificate-of-origin' || 
          doc.type === 'quality-certificate' ||
          doc.type === 'safety-certificate'
        ))
      }
    } catch (error) {
      console.error("Error fetching documents:", error)
    }
  }

  const handleSubmit = async () => {
    if (!exporterName || !exporterId) {
      toast({
        title: "Validation Error",
        description: "Please provide exporter name and ID",
        variant: "destructive",
      })
      return
    }

    if (selectedDocuments.length === 0) {
      toast({
        title: "Validation Error",
        description: "Please select at least one supporting document",
        variant: "destructive",
      })
      return
    }

    setSubmitting(true)
    try {
      const response = await fetch("/api/integrations/government/permits/apply", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contractId,
          commodity,
          quantity: parseFloat(quantity),
          unit,
          origin: origin || "Ghana",
          destination,
          exporterName,
          exporterId,
          documents: selectedDocuments.map((docId) => {
            const doc = documents.find((d) => d.id === docId)
            return {
              type: doc?.type || "other",
              documentId: docId,
            }
          }),
        }),
      })

      if (response.ok) {
        const result = await response.json()
        toast({
          title: "Success",
          description: `Export permit application submitted. Application Number: ${result.applicationNumber}`,
        })
        onOpenChange(false)
        if (onSuccess) {
          onSuccess()
        }
        // Reset form
        setSelectedDocuments([])
        setExporterName("")
        setExporterId("")
        setNotes("")
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to submit permit application")
      }
    } catch (error) {
      console.error("Error submitting permit application:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to submit permit application",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  const toggleDocument = (docId: string) => {
    setSelectedDocuments((prev) =>
      prev.includes(docId)
        ? prev.filter((id) => id !== docId)
        : [...prev, docId]
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Apply for Export Permit</DialogTitle>
          <DialogDescription>
            Submit an export permit application for contract {contractNumber}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Contract Information */}
          <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg space-y-2">
            <p className="text-sm font-medium mb-2">Contract Information:</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-slate-600 dark:text-slate-400">Commodity:</span>{" "}
                <span className="font-medium">{commodity}</span>
              </div>
              <div>
                <span className="text-slate-600 dark:text-slate-400">Quantity:</span>{" "}
                <span className="font-medium">
                  {quantity} {unit}
                </span>
              </div>
              <div>
                <span className="text-slate-600 dark:text-slate-400">Origin:</span>{" "}
                <span className="font-medium">{origin || "Ghana"}</span>
              </div>
              <div>
                <span className="text-slate-600 dark:text-slate-400">Destination:</span>{" "}
                <span className="font-medium">{destination}</span>
              </div>
            </div>
          </div>

          {/* Exporter Information */}
          <div className="space-y-4">
            <div>
              <Label htmlFor="exporterName">Exporter Name *</Label>
              <Input
                id="exporterName"
                value={exporterName}
                onChange={(e) => setExporterName(e.target.value)}
                placeholder="Enter exporter company name"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="exporterId">Exporter ID/Registration Number *</Label>
              <Input
                id="exporterId"
                value={exporterId}
                onChange={(e) => setExporterId(e.target.value)}
                placeholder="Enter exporter registration number"
                className="mt-1"
              />
            </div>
          </div>

          {/* Supporting Documents */}
          <div>
            <Label className="mb-2 block">Supporting Documents *</Label>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
              Select documents to include with your permit application
            </p>
            {documents.length === 0 ? (
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg text-center text-sm text-slate-600 dark:text-slate-400">
                <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No supporting documents found. Please upload documents first.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className={`flex items-center justify-between p-2 rounded border cursor-pointer transition-colors ${
                      selectedDocuments.includes(doc.id)
                        ? "bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-700"
                        : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
                    }`}
                    onClick={() => toggleDocument(doc.id)}
                  >
                    <div className="flex items-center gap-2 flex-1">
                      {selectedDocuments.includes(doc.id) ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                      ) : (
                        <div className="h-5 w-5 rounded-full border-2 border-slate-300 dark:border-slate-600" />
                      )}
                      <div className="flex-1">
                        <p className="text-sm font-medium">{doc.title || doc.type}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {doc.type.replace("-", " ")}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Additional Notes */}
          <div>
            <Label htmlFor="notes">Additional Notes</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional information for the permit application..."
              className="mt-1"
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={submitting || selectedDocuments.length === 0 || !exporterName || !exporterId}
            variant="success"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit Application"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
