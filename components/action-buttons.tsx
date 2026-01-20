"use client"

import { Button } from "@/components/ui/button"
import { Download, Printer, RefreshCw, FileDown } from "lucide-react"
import { useRouter } from "next/navigation"

interface DownloadPDFButtonProps {
  entityType: "contract" | "invoice"
  entityId: string
  variant?: "default" | "outline" | "ghost"
  size?: "default" | "sm" | "lg" | "icon"
}

export function DownloadPDFButton({
  entityType,
  entityId,
  variant = "outline",
  size = "default",
}: DownloadPDFButtonProps) {
  const handleDownload = () => {
    window.open(`/api/export/pdf/${entityType}/${entityId}`, "_blank")
  }

  return (
    <Button variant={variant} size={size} onClick={handleDownload}>
      <Download className="h-4 w-4 mr-2" />
      Download PDF
    </Button>
  )
}

interface PrintButtonProps {
  entityType: "contract" | "invoice"
  entityId: string
  variant?: "default" | "outline" | "ghost"
  size?: "default" | "sm" | "lg" | "icon"
}

export function PrintButton({
  entityType,
  entityId,
  variant = "outline",
  size = "default",
}: PrintButtonProps) {
  const handlePrint = () => {
    const printWindow = window.open(`/api/export/pdf/${entityType}/${entityId}`, "_blank")
    if (printWindow) {
      printWindow.onload = () => {
        printWindow.print()
      }
    }
  }

  return (
    <Button variant={variant} size={size} onClick={handlePrint}>
      <Printer className="h-4 w-4 mr-2" />
      Print
    </Button>
  )
}

interface RefreshButtonProps {
  onRefresh: () => void
  loading?: boolean
  variant?: "default" | "outline" | "ghost"
  size?: "default" | "sm" | "lg" | "icon"
  className?: string
}

export function RefreshButton({
  onRefresh,
  loading = false,
  variant = "outline",
  size = "default",
  className = "",
}: RefreshButtonProps) {
  return (
    <Button
      variant={variant}
      size={size}
      onClick={onRefresh}
      disabled={loading}
      className={className}
    >
      <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
      {loading ? "Refreshing..." : "Refresh"}
    </Button>
  )
}

interface ExportButtonProps {
  onExport: () => void
  variant?: "default" | "outline" | "ghost"
  size?: "default" | "sm" | "lg" | "icon"
  label?: string
}

export function ExportButton({
  onExport,
  variant = "outline",
  size = "default",
  label = "Export CSV",
}: ExportButtonProps) {
  return (
    <Button variant={variant} size={size} onClick={onExport}>
      <FileDown className="h-4 w-4 mr-2" />
      {label}
    </Button>
  )
}
