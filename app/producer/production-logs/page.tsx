"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { Button } from "@/components/ui/button"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { EmptyState } from "@/components/empty-state"
import { useToast } from "@/hooks/use-toast"
import { ClipboardList, Plus } from "lucide-react"

interface ProductionLog {
  id: string
  producerId: string
  contractId?: string | null
  logDate: string
  quantity: string
  unit: string
  notes?: string | null
  createdAt: string
  updatedAt: string
}

export default function ProducerProductionLogsPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [logs, setLogs] = useState<ProductionLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchLogs = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await fetch("/api/producer/production-logs")
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to load production logs")
      }
      const data = await res.json()
      setLogs(Array.isArray(data) ? data : data.data || [])
    } catch (e: any) {
      setError(e?.message || "Failed to load production logs")
      toast({
        title: "Error",
        description: e?.message || "Failed to load production logs",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLogs()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this production log?")) return
    try {
      const res = await fetch(`/api/producer/production-logs/${id}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to delete production log")
      }
      toast({ title: "Deleted", description: "Production log deleted" })
      fetchLogs()
    } catch (e: any) {
      toast({
        title: "Error",
        description: e?.message || "Failed to delete production log",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={6} columns={6} />
  }

  if (error) {
    return <ErrorState title="Failed to load production logs" description={error} onRetry={fetchLogs} />
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Production Logs</h1>
          <p className="text-slate-600 mt-1">Daily production entries with photo, timestamp, and GPS evidence</p>
        </div>
        <Button onClick={() => router.push("/producer/production-logs/new")}>
          <Plus className="h-4 w-4 mr-2" />
          New Log
        </Button>
      </div>

      {logs.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No production logs yet"
          description="Create your first daily production log to start building evidence."
          action={{
            label: "Create Log",
            onClick: () => router.push("/producer/production-logs/new"),
          }}
        />
      ) : (
        <EnhancedTable
          columns={[
            {
              header: "Date",
              accessor: "logDate",
              sortable: true,
              render: (v) => new Date(v).toLocaleDateString(),
            },
            {
              header: "Quantity",
              accessor: "quantity",
              sortable: true,
              render: (v, row) => `${v} ${row.unit}`,
            },
            {
              header: "Unit",
              accessor: "unit",
              sortable: true,
              filterable: true,
            },
            {
              header: "Contract",
              accessor: "contractId",
              render: (v) => (v ? String(v).slice(0, 8) : "—"),
            },
            {
              header: "Notes",
              accessor: "notes",
              render: (v) => (v ? String(v) : "—"),
            },
            {
              header: "Actions",
              accessor: "id",
              sortable: false,
              render: (id, row) => (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => router.push(`/producer/production-logs/${id}`)}>
                    View
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => handleDelete(id)}>
                    Delete
                  </Button>
                </div>
              ),
            },
          ]}
          data={logs}
          searchable={true}
          searchPlaceholder="Search logs..."
          pagination={true}
          pageSize={10}
          onRowClick={(row) => router.push(`/producer/production-logs/${row.id}`)}
          exportFilename="producer-production-logs"
        />
      )}
    </div>
  )
}

