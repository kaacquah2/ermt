"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

type ExportCaseRow = {
  id: string
  caseNumber: string
  status: string
  contractId: string
  contractNumber: string
  commodity: string
  destination: string
  shipmentNumber?: string | null
  exporterName: string
  updatedAt: string
}

export default function RegulatorExportCasesPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [rows, setRows] = useState<ExportCaseRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchCases = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await fetch("/api/exports/cases")
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j?.error || "Failed to load export cases")
      }
      const j = await res.json()
      setRows(j?.cases || [])
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load export cases")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Canonical enterprise roles (see `lib/roles.ts`)
    if (session?.user?.role !== "Compliance Manager") {
      router.push("/dashboard")
      return
    }
    fetchCases()
  }, [session])

  if (loading) return <LoadingSkeleton.TableSkeleton rows={8} columns={6} />
  if (error) return <ErrorState title="Failed to load export cases" description={error} onRetry={fetchCases} />

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Export Cases (Regulator View)</h1>
          <p className="text-slate-600 dark:text-slate-400">Read-only oversight of Ghana export workflow</p>
        </div>
        <Button variant="outline" onClick={fetchCases}>
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cases</CardTitle>
        </CardHeader>
        <CardContent>
          <EnhancedTable
            columns={[
              { header: "Case #", accessor: "caseNumber", sortable: true },
              { header: "Exporter", accessor: "exporterName", sortable: true, filterable: true },
              { header: "Contract", accessor: "contractNumber", sortable: true, filterable: true },
              { header: "Commodity", accessor: "commodity", sortable: true, filterable: true },
              { header: "Destination", accessor: "destination", sortable: true, filterable: true },
              {
                header: "Status",
                accessor: "status",
                render: (v) => <Badge variant={v === "blocked" ? "destructive" : v === "released" ? "default" : "outline"}>{v}</Badge>,
                sortable: true,
                filterable: true,
              },
              {
                header: "Updated",
                accessor: "updatedAt",
                render: (v) => new Date(v).toLocaleString(),
                sortable: true,
              },
            ]}
            data={rows}
            searchable
            searchPlaceholder="Search cases..."
            pagination
            pageSize={10}
            exportFilename="regulator-export-cases"
          />
        </CardContent>
      </Card>
    </div>
  )
}

