"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"

interface DocumentUploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  contractId?: string
  shipmentId?: string
  onSuccess?: () => void
}

const DOCUMENT_TYPES = [
  { value: "bill-of-lading", label: "Bill of Lading" },
  { value: "certificate-of-origin", label: "Certificate of Origin" },
  { value: "export-permit", label: "Export Permit" },
  { value: "quality-certificate", label: "Quality Certificate" },
  { value: "safety-certificate", label: "Safety Certificate" },
  { value: "customs-declaration", label: "Customs Declaration" },
  { value: "insurance-certificate", label: "Insurance Certificate" },
  { value: "other", label: "Other" },
]

export function DocumentUploadDialog({
  open,
  onOpenChange,
  contractId,
  shipmentId,
  onSuccess,
}: DocumentUploadDialogProps) {
  const [file, setFile] = useState<File | null>(null)
  const [type, setType] = useState<string>("")
  const [title, setTitle] = useState<string>("")
  const [number, setNumber] = useState<string>("")
  const [uploading, setUploading] = useState(false)
  const { toast } = useToast()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      // Validate file size (10MB max)
      if (selectedFile.size > 10 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "File size must be less than 10MB",
          variant: "destructive",
        })
        return
      }
      setFile(selectedFile)
      // Auto-fill title if empty
      if (!title) {
        setTitle(selectedFile.name.replace(/\.[^/.]+$/, ""))
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!file || !type) {
      toast({
        title: "Validation Error",
        description: "Please select a file and document type",
        variant: "destructive",
      })
      return
    }

    setUploading(true)

    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("type", type)
      if (title) formData.append("title", title)
      if (number) formData.append("number", number)
      if (contractId) formData.append("contractId", contractId)
      if (shipmentId) formData.append("shipmentId", shipmentId)

      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to upload document")
      }

      const data = await response.json()

      toast({
        title: "Success",
        description: "Document uploaded successfully",
      })

      // Reset form
      setFile(null)
      setType("")
      setTitle("")
      setNumber("")
      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error("Upload error:", error)
      toast({
        title: "Upload Failed",
        description: error instanceof Error ? error.message : "Failed to upload document",
        variant: "destructive",
      })
    } finally {
      setUploading(false)
    }
  }

  const handleClose = () => {
    if (!uploading) {
      setFile(null)
      setType("")
      setTitle("")
      setNumber("")
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Upload Document</DialogTitle>
          <DialogDescription>
            Upload a compliance document. Supported formats: PDF, Images, Office documents (max 10MB)
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="file">File *</Label>
            <Input
              id="file"
              type="file"
              onChange={handleFileChange}
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.txt,.csv"
              required
              disabled={uploading}
            />
            {file && (
              <p className="text-sm text-slate-600">
                Selected: {file.name} ({(file.size / 1024).toFixed(2)} KB)
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Document Type *</Label>
            <Select value={type} onValueChange={setType} required disabled={uploading}>
              <SelectTrigger id="type">
                <SelectValue placeholder="Select document type" />
              </SelectTrigger>
              <SelectContent>
                {DOCUMENT_TYPES.map((docType) => (
                  <SelectItem key={docType.value} value={docType.value}>
                    {docType.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document title (optional)"
              disabled={uploading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="number">Document Number</Label>
            <Input
              id="number"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="e.g., BOL-2025-001 (optional)"
              disabled={uploading}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={uploading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={uploading || !file || !type}>
              {uploading ? "Uploading..." : "Upload Document"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
