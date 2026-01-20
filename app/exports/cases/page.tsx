"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { EmptyState } from "@/components/empty-state"
import { EnhancedTable } from "@/components/enhanced-table"
import { usePermissions } from "@/hooks/use-permissions"
import { useToast } from "@/hooks/use-toast"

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

export default function ExportCasesPage() {
  const router = useRouter()
  const { toast } = useToast()
  const { has } = usePermissions()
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
      const cases = (j?.cases || []) as ExportCaseRow[]
      setRows(cases)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load export cases")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCases()
  }, [])

  if (loading) return <LoadingSkeleton.TableSkeleton rows={8} columns={6} />
  if (error) return <ErrorState title="Failed to load export cases" description={error} onRetry={fetchCases} />

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Export Cases</h1>
          <p className="text-slate-600 dark:text-slate-400">Ghana export workflow (paperless, gated release)</p>
        </div>
        <div className="flex gap-2">
          {has("create-export-case" as any) && (
            <Button onClick={() => router.push("/exports/cases/new")}>New Export Case</Button>
          )}
          <Button variant="outline" onClick={fetchCases}>
            Refresh
          </Button>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No export cases yet" description="Create your first export case to start the Ghana workflow." />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Cases</CardTitle>
          </CardHeader>
          <CardContent>
            <EnhancedTable
              columns={[
                {
                  header: "Case #",
                  accessor: "caseNumber",
                  sortable: true,
                  render: (v, row) => (
                    <Button variant="link" className="p-0 h-auto" onClick={() => router.push(`/exports/cases/${row.id}`)}>
                      {v}
                    </Button>
                  ),
                },
                { header: "Exporter", accessor: "exporterName", sortable: true, filterable: true },
                {
                  header: "Contract",
                  accessor: "contractNumber",
                  sortable: true,
                  render: (v, row) => (
                    <Button variant="link" className="p-0 h-auto" onClick={() => router.push(`/contracts/${row.contractId}`)}>
                      {v}
                    </Button>
                  ),
                },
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
                  header: "Shipment",
                  accessor: "shipmentNumber",
                  render: (v) => (v ? <Badge variant="outline">{v}</Badge> : <span className="text-slate-400">—</span>),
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
              onRowClick={(row) => router.push(`/exports/cases/${row.id}`)}
              exportFilename="export-cases"
            />
          </CardContent>
        </Card>
      )}
    </div>
  )
}

