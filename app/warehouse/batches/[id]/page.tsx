"use client"

import { useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { QRCodeCanvas } from "qrcode.react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { StatusBadge } from "@/components/status-badge"
import { EnhancedTable } from "@/components/enhanced-table"
import { useToast } from "@/hooks/use-toast"
import { ClipboardCopy, Link2, RefreshCcw, Scale, Truck } from "lucide-react"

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

interface Intake {
  id: string
  intakeNumber: string
}

interface Adjustment {
  id: string
  type: string
  qtyDelta: string
  unit: string
  reason?: string | null
  createdAt: string
}

interface Allocation {
  id: string
  shipmentId: string
  batchId: string
  allocatedQty: string
  unit: string
  allocatedAt: string
}

interface ShipmentOption {
  id: string
  shipmentNumber: string
  status: string
}

export default function WarehouseBatchDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const id = params.id as string

  const [batch, setBatch] = useState<Batch | null>(null)
  const [intake, setIntake] = useState<Intake | null>(null)
  const [adjustments, setAdjustments] = useState<Adjustment[]>([])
  const [allocations, setAllocations] = useState<Allocation[]>([])
  const [computed, setComputed] = useState<any>(null)

  const [shipments, setShipments] = useState<ShipmentOption[]>([])
  const [selectedShipmentId, setSelectedShipmentId] = useState("")
  const [allocQty, setAllocQty] = useState("")
  const [allocating, setAllocating] = useState(false)

  const [adjType, setAdjType] = useState("shrinkage")
  const [adjQtyDelta, setAdjQtyDelta] = useState("")
  const [adjReason, setAdjReason] = useState("")
  const [savingAdj, setSavingAdj] = useState(false)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchBatch = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await fetch(`/api/warehouse/batches/${id}`)
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || "Failed to load batch")
      }
      const data = await res.json()
      setBatch(data.batch)
      setIntake(data.intake)
      setAdjustments(Array.isArray(data.adjustments) ? data.adjustments : [])
      setAllocations(Array.isArray(data.allocations) ? data.allocations : [])
      setComputed(data.computed)
    } catch (e: any) {
      setError(e?.message || "Failed to load batch")
    } finally {
      setLoading(false)
    }
  }

  const fetchShipments = async (contractId?: string | null) => {
    try {
      const url = contractId ? `/api/shipments?contractId=${encodeURIComponent(contractId)}` : "/api/shipments"
      const res = await fetch(url)
      if (!res.ok) return
      const data = await res.json()
      setShipments(
        (Array.isArray(data) ? data : data.data || []).map((s: any) => ({
          id: s.id,
          shipmentNumber: s.shipmentNumber,
          status: s.status,
        }))
      )
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (id) fetchBatch()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    if (batch) fetchShipments(batch.contractId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batch?.contractId])

  const copyQr = async () => {
    if (!batch?.qrPayload) return
    try {
      await navigator.clipboard.writeText(batch.qrPayload)
      toast({ title: "Copied", description: "QR payload copied to clipboard" })
    } catch {
      toast({ title: "Copy failed", description: "Could not copy to clipboard", variant: "destructive" })
    }
  }

  const addAdjustment = async () => {
    if (!adjQtyDelta.trim()) {
      toast({ title: "Missing quantity", description: "Enter qty delta (e.g., -2.50)", variant: "destructive" })
      return
    }
    try {
      setSavingAdj(true)
      const res = await fetch(`/api/warehouse/batches/${id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: adjType,
          qtyDelta: adjQtyDelta,
          reason: adjReason || undefined,
        }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || "Failed to add adjustment")
      }
      toast({ title: "Added", description: "Adjustment recorded" })
      setAdjQtyDelta("")
      setAdjReason("")
      fetchBatch()
    } catch (e: any) {
      toast({ title: "Error", description: e?.message || "Failed to add adjustment", variant: "destructive" })
    } finally {
      setSavingAdj(false)
    }
  }

  const linkToShipment = async () => {
    if (!selectedShipmentId) {
      toast({ title: "Select shipment", description: "Choose a shipment", variant: "destructive" })
      return
    }
    if (!allocQty.trim()) {
      toast({ title: "Enter quantity", description: "Enter allocated quantity", variant: "destructive" })
      return
    }
    try {
      setAllocating(true)
      const res = await fetch(`/api/shipments/${selectedShipmentId}/batches/link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId: id, allocatedQty: allocQty, unit: batch?.unit || "kg" }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || "Failed to link batch to shipment")
      }
      toast({ title: "Linked", description: "Batch allocated to shipment" })
      setAllocQty("")
      fetchBatch()
    } catch (e: any) {
      toast({ title: "Error", description: e?.message || "Failed to link batch to shipment", variant: "destructive" })
    } finally {
      setAllocating(false)
    }
  }

  if (loading) return <LoadingSkeleton />
  if (error) return <ErrorState title="Failed to load batch" description={error} onRetry={fetchBatch} />
  if (!batch) return <ErrorState title="Not found" description="Batch not found" />

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Button variant="outline" onClick={() => router.push("/warehouse/batches")}>
            ← Back
          </Button>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mt-4">{batch.batchNumber}</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            {batch.commodity} • <StatusBadge status={batch.status} />
          </p>
        </div>
        <Button variant="outline" onClick={fetchBatch}>
          <RefreshCcw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>QR Code</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col md:flex-row gap-4 md:items-center md:justify-between">
                <div className="space-y-1">
                  <p className="text-sm text-slate-600">QR Payload</p>
                  <p className="font-mono text-xs break-all">{batch.qrPayload}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={copyQr}>
                    <ClipboardCopy className="h-4 w-4 mr-2" />
                    Copy
                  </Button>
                  <Button variant="outline" onClick={() => window.print()}>
                    Print
                  </Button>
                </div>
              </div>
              <div className="flex justify-center">
                <QRCodeCanvas value={batch.qrPayload} size={180} includeMargin />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Allocations (Batch → Shipment)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-slate-200 p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Shipment</Label>
                    <select
                      className="w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-sm"
                      value={selectedShipmentId}
                      onChange={(e) => setSelectedShipmentId(e.target.value)}
                    >
                      <option value="">Select shipment…</option>
                      {shipments.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.shipmentNumber} ({s.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Allocate Qty ({batch.unit})</Label>
                    <Input type="number" step="0.01" value={allocQty} onChange={(e) => setAllocQty(e.target.value)} />
                  </div>
                </div>
                <Button onClick={linkToShipment} disabled={allocating}>
                  <Truck className="h-4 w-4 mr-2" />
                  {allocating ? "Linking…" : "Link to Shipment"}
                </Button>
              </div>

              {allocations.length === 0 ? (
                <div className="text-sm text-slate-600">No allocations yet.</div>
              ) : (
                <EnhancedTable
                  columns={[
                    { header: "Shipment", accessor: "shipmentId", render: (v) => String(v).slice(0, 8) },
                    { header: "Allocated", accessor: "allocatedQty", render: (v, row) => `${v} ${row.unit}` },
                    { header: "Allocated At", accessor: "allocatedAt", render: (v) => new Date(v).toLocaleString() },
                  ]}
                  data={allocations}
                  searchable={false}
                  filterable={false}
                  pagination={true}
                  pageSize={5}
                  exportFilename="batch-allocations"
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Adjustments</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-slate-200 p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <select
                      className="w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-sm"
                      value={adjType}
                      onChange={(e) => setAdjType(e.target.value)}
                    >
                      <option value="shrinkage">shrinkage</option>
                      <option value="damage">damage</option>
                      <option value="reweigh">reweigh</option>
                      <option value="correction">correction</option>
                      <option value="other">other</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Qty Delta ({batch.unit})</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={adjQtyDelta}
                      onChange={(e) => setAdjQtyDelta(e.target.value)}
                      placeholder="-2.50"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-3">
                    <Label>Reason</Label>
                    <Textarea value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Explain the adjustment…" />
                  </div>
                </div>
                <Button onClick={addAdjustment} disabled={savingAdj}>
                  <Scale className="h-4 w-4 mr-2" />
                  {savingAdj ? "Saving…" : "Add Adjustment"}
                </Button>
              </div>

              {adjustments.length === 0 ? (
                <div className="text-sm text-slate-600">No adjustments.</div>
              ) : (
                <EnhancedTable
                  columns={[
                    { header: "Type", accessor: "type" },
                    { header: "Delta", accessor: "qtyDelta", render: (v, row) => `${v} ${row.unit}` },
                    { header: "Reason", accessor: "reason", render: (v) => v || "—" },
                    { header: "Created", accessor: "createdAt", render: (v) => new Date(v).toLocaleString() },
                  ]}
                  data={adjustments}
                  searchable={false}
                  filterable={false}
                  pagination={true}
                  pageSize={5}
                  exportFilename="batch-adjustments"
                />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Batch Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Net (base)</span>
                <span className="font-medium">{batch.netWeight} {batch.unit}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Adjustments sum</span>
                <span className="font-medium">{computed ? Number(computed.adjustmentsSum).toFixed(2) : "0.00"} {batch.unit}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Allocated sum</span>
                <span className="font-medium">{computed ? Number(computed.allocatedSum).toFixed(2) : "0.00"} {batch.unit}</span>
              </div>
              <div className="flex justify-between border-t pt-2">
                <span className="text-slate-600">Available</span>
                <span className="font-bold">{computed ? Number(computed.available).toFixed(2) : "0.00"} {batch.unit}</span>
              </div>
              {intake && (
                <div className="pt-3 border-t">
                  <p className="text-slate-600 mb-1">Intake</p>
                  <Button variant="link" className="p-0 h-auto" onClick={() => router.push(`/warehouse/intakes/${batch.intakeId}`)}>
                    {intake.intakeNumber}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

