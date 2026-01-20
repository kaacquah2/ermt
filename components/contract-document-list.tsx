"use client"

import { useState } from "react"
import { DocumentList } from "@/components/document-list"
import { DocumentUploadDialog } from "@/components/document-upload-dialog"

interface ContractDocumentListProps {
  contractId: string
}

export function ContractDocumentList({ contractId }: ContractDocumentListProps) {
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)

  return (
    <>
      <DocumentList
        contractId={contractId}
        showUpload={true}
        onUploadClick={() => setUploadDialogOpen(true)}
      />
      <DocumentUploadDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        contractId={contractId}
      />
    </>
  )
}
