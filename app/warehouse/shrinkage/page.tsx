"use client"

import { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EnhancedTable } from "@/components/enhanced-table"
import { useToast } from "@/hooks/use-toast"
import { StatCard } from "@/components/stat-card"

interface Warehouse {
  id: string
  name: string
}

interface CommodityRow {
  commodity: string
  received: number
  adjustments: number
  allocated: number
  shrinkage: number
}

export default function WarehouseShrinkagePage() {
  const { toast } = useToast()
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [loading, setLoading] = useState(false)
  const [report, setReport] = useState<{ totals: any; byCommodity: CommodityRow[] } | null>(null)

  useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/warehouses")
      if (res.ok) setWarehouses(await res.json())
    }
    load()
  }, [])

  const run = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (warehouseId) params.set("warehouseId", warehouseId)
      if (from) params.set("from", new Date(from).toISOString())
      if (to) params.set("to", new Date(to).toISOString())
      const res = await fetch(`/api/warehouse/reports/shrinkage?${params.toString()}`)
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || "Failed to load report")
      }
      setReport(await res.json())
    } catch (e: any) {
      toast({ title: "Error", description: e?.message || "Failed to load report", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  const totals = report?.totals

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Shrinkage Report</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">Received vs allocated vs adjustments (by commodity)</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label>Warehouse</Label>
            <select
              className="w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-sm"
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
            >
              <option value="">All warehouses</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label>From</Label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>To</Label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button onClick={run} disabled={loading} className="w-full">
              {loading ? "Loading…" : "Run Report"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {totals && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard label="Received" value={totals.received?.toFixed ? totals.received.toFixed(2) : totals.received} icon="📥" color="blue" />
          <StatCard label="Adjustments" value={totals.adjustments?.toFixed ? totals.adjustments.toFixed(2) : totals.adjustments} icon="🧾" color="amber" />
          <StatCard label="Allocated" value={totals.allocated?.toFixed ? totals.allocated.toFixed(2) : totals.allocated} icon="🚚" color="green" />
          <StatCard label="Net (Received+Adj-Alloc)" value={totals.shrinkage?.toFixed ? totals.shrinkage.toFixed(2) : totals.shrinkage} icon="📉" color="red" />
        </div>
      )}

      {report && (
        <EnhancedTable
          title="By Commodity"
          columns={[
            { header: "Commodity", accessor: "commodity", sortable: true, filterable: true },
            { header: "Received", accessor: "received", sortable: true, render: (v) => Number(v).toFixed(2) },
            { header: "Adjustments", accessor: "adjustments", sortable: true, render: (v) => Number(v).toFixed(2) },
            { header: "Allocated", accessor: "allocated", sortable: true, render: (v) => Number(v).toFixed(2) },
            { header: "Net", accessor: "shrinkage", sortable: true, render: (v) => Number(v).toFixed(2) },
          ]}
          data={report.byCommodity || []}
          searchable={true}
          searchPlaceholder="Search commodity…"
          pagination={true}
          pageSize={10}
          exportFilename="warehouse-shrinkage"
        />
      )}
    </div>
  )
}

