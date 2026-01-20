"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Printer } from "lucide-react"

interface PrintViewProps {
  children: React.ReactNode
  title?: string
  className?: string
}

export function PrintView({ children, title, className }: PrintViewProps) {
  const handlePrint = () => {
    window.print()
  }

  useEffect(() => {
    // Add print styles
    const style = document.createElement("style")
    style.textContent = `
      @media print {
        body * {
          visibility: hidden;
        }
        .print-content, .print-content * {
          visibility: visible;
        }
        .print-content {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
        }
        .no-print {
          display: none !important;
        }
        @page {
          margin: 1cm;
        }
      }
    `
    document.head.appendChild(style)

    return () => {
      document.head.removeChild(style)
    }
  }, [])

  return (
    <div className={className}>
      <div className="no-print mb-4 flex justify-end">
        <Button onClick={handlePrint}>
          <Printer className="mr-2 h-4 w-4" />
          Print
        </Button>
      </div>
      <div className="print-content">
        {title && (
          <div className="mb-6">
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="text-slate-600">Generated on {new Date().toLocaleString()}</p>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
