"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { Button } from "@/components/ui/button"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { StatusBadge } from "@/components/status-badge"
import { useToast } from "@/hooks/use-toast"
import { Plus } from "lucide-react"

interface Intake {
  id: string
  intakeNumber: string
  warehouseId: string
  producerId: string
  contractId?: string | null
  commodity: string
  receivedAt: string
  receivedBy: string
  status: string
  notes?: string | null
}

export default function WarehouseIntakesPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [data, setData] = useState<Intake[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchIntakes = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await fetch("/api/warehouse/intakes")
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || "Failed to load intakes")
      }
      setData(await res.json())
    } catch (e: any) {
      setError(e?.message || "Failed to load intakes")
      toast({ title: "Error", description: e?.message || "Failed to load intakes", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchIntakes()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) return <LoadingSkeleton.TableSkeleton rows={8} columns={7} />
  if (error) return <ErrorState title="Failed to load warehouse intakes" description={error} onRetry={fetchIntakes} />

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Warehouse Intakes</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">Receiving records and weighbridge capture</p>
        </div>
        <Button onClick={() => router.push("/warehouse/intakes/new")}>
          <Plus className="h-4 w-4 mr-2" />
          New Intake
        </Button>
      </div>

      <EnhancedTable
        columns={[
          { header: "Intake #", accessor: "intakeNumber", sortable: true },
          { header: "Commodity", accessor: "commodity", sortable: true, filterable: true },
          {
            header: "Status",
            accessor: "status",
            sortable: true,
            filterable: true,
            filterType: "select",
            filterOptions: [
              { label: "Pending", value: "pending" },
              { label: "Weighed", value: "weighed" },
              { label: "Batched", value: "batched" },
              { label: "Closed", value: "closed" },
              { label: "Cancelled", value: "cancelled" },
            ],
            render: (v) => <StatusBadge status={v} />,
          },
          {
            header: "Received",
            accessor: "receivedAt",
            sortable: true,
            render: (v) => new Date(v).toLocaleString(),
          },
          { header: "Warehouse", accessor: "warehouseId", render: (v) => String(v).slice(0, 8) },
          { header: "Producer", accessor: "producerId", render: (v) => String(v).slice(0, 8) },
          {
            header: "Actions",
            accessor: "id",
            sortable: false,
            render: (id) => (
              <Button variant="outline" size="sm" onClick={() => router.push(`/warehouse/intakes/${id}`)}>
                View
              </Button>
            ),
          },
        ]}
        data={data}
        searchable={true}
        searchPlaceholder="Search intakes…"
        pagination={true}
        pageSize={10}
        onRowClick={(row) => router.push(`/warehouse/intakes/${row.id}`)}
        exportFilename="warehouse-intakes"
      />
    </div>
  )
}

