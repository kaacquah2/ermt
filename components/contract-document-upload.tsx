"use client"

import { useState } from "react"
import { DocumentUploadDialog } from "@/components/document-upload-dialog"
import { Button } from "@/components/ui/button"
import { FileUp } from "lucide-react"

interface ContractDocumentUploadProps {
  contractId: string
  contractNumber: string
}

export function ContractDocumentUpload({ contractId, contractNumber }: ContractDocumentUploadProps) {
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setUploadDialogOpen(true)}
        className="gap-2"
      >
        <FileUp className="h-4 w-4" />
        Upload Document
      </Button>
      <DocumentUploadDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        contractId={contractId}
      />
    </>
  )
}
