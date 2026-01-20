"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { StatusBadge } from "@/components/status-badge"
import { useToast } from "@/hooks/use-toast"
import { QrCode, RefreshCcw } from "lucide-react"

interface Batch {
  id: string
  batchNumber: string
  intakeId: string
  warehouseId: string
  contractId?: string | null
  commodity: string
  netWeight: string
  unit: string
  qrPayload: string
  status: string
  createdAt: string
}

export default function WarehouseBatchesPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [data, setData] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [qrSearch, setQrSearch] = useState("")

  const fetchBatches = async (qr?: string) => {
    try {
      setLoading(true)
      setError(null)
      const url = qr ? `/api/warehouse/batches?qr=${encodeURIComponent(qr)}` : "/api/warehouse/batches"
      const res = await fetch(url)
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || "Failed to load batches")
      }
      setData(await res.json())
    } catch (e: any) {
      setError(e?.message || "Failed to load batches")
      toast({ title: "Error", description: e?.message || "Failed to load batches", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBatches()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => {
    if (!qrSearch.trim()) return data
    const q = qrSearch.trim().toLowerCase()
    return data.filter((b) => b.qrPayload?.toLowerCase().includes(q) || b.batchNumber?.toLowerCase().includes(q))
  }, [data, qrSearch])

  if (loading) return <LoadingSkeleton.TableSkeleton rows={10} columns={7} />
  if (error) return <ErrorState title="Failed to load batches" description={error} onRetry={() => fetchBatches()} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Batches & QR Tracking</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">Search by QR payload (scan/paste) or batch number</p>
        </div>
        <Button variant="outline" onClick={() => fetchBatches()}>
          <RefreshCcw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-3 md:items-center">
        <div className="flex-1">
          <div className="relative">
            <QrCode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              value={qrSearch}
              onChange={(e) => setQrSearch(e.target.value)}
              placeholder="Scan or paste QR payload / batch number…"
            />
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            if (qrSearch.trim()) fetchBatches(qrSearch.trim())
            else fetchBatches()
          }}
        >
          Search
        </Button>
        <Button variant="outline" onClick={() => { setQrSearch(""); fetchBatches(); }}>
          Clear
        </Button>
      </div>

      <EnhancedTable
        columns={[
          { header: "Batch #", accessor: "batchNumber", sortable: true },
          { header: "Commodity", accessor: "commodity", sortable: true, filterable: true },
          { header: "Status", accessor: "status", sortable: true, filterable: true, render: (v) => <StatusBadge status={v} /> },
          { header: "Net", accessor: "netWeight", sortable: true, render: (v, row) => `${v} ${row.unit}` },
          { header: "QR", accessor: "qrPayload", render: (v) => <span className="font-mono text-xs">{String(v).slice(0, 34)}…</span> },
          { header: "Created", accessor: "createdAt", sortable: true, render: (v) => new Date(v).toLocaleString() },
          {
            header: "Actions",
            accessor: "id",
            sortable: false,
            render: (id) => (
              <Button variant="outline" size="sm" onClick={() => router.push(`/warehouse/batches/${id}`)}>
                View
              </Button>
            ),
          },
        ]}
        data={filtered}
        searchable={true}
        searchPlaceholder="Search table…"
        pagination={true}
        pageSize={10}
        onRowClick={(row) => router.push(`/warehouse/batches/${row.id}`)}
        exportFilename="warehouse-batches"
      />
    </div>
  )
}

