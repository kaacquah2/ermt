"use client"

import { useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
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
import { usePermissions } from "@/hooks/use-permissions"
import { MapPin, PackagePlus, RefreshCcw, Scale, Upload } from "lucide-react"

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

interface WeighbridgeRecord {
  id: string
  netWeight: string
  unit: string
  ticketNumber?: string | null
  vehiclePlate?: string | null
  weighedAt: string
  metadata?: any
}

interface Batch {
  id: string
  batchNumber: string
  qrPayload: string
  netWeight: string
  unit: string
  status: string
  createdAt: string
}

export default function WarehouseIntakeDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const { has } = usePermissions()
  const id = params.id as string

  const [intake, setIntake] = useState<Intake | null>(null)
  const [weighbridge, setWeighbridge] = useState<WeighbridgeRecord[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [gps, setGps] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null)
  const [gpsStatus, setGpsStatus] = useState<string>("Not captured")

  const [wbTicketNumber, setWbTicketNumber] = useState("")
  const [wbVehiclePlate, setWbVehiclePlate] = useState("")
  const [wbGross, setWbGross] = useState("")
  const [wbTare, setWbTare] = useState("")
  const [wbNet, setWbNet] = useState("")
  const [wbUnit, setWbUnit] = useState("kg")
  const [wbFile, setWbFile] = useState<File | null>(null)
  const [savingWb, setSavingWb] = useState(false)

  const [batchCount, setBatchCount] = useState(2)
  const [batchWeights, setBatchWeights] = useState<string[]>([])
  const [creatingBatches, setCreatingBatches] = useState(false)

  const canCaptureWeighbridge = has("create-weighbridge-record" as any)
  const canCreateBatches = has("create-warehouse-batch" as any)

  const fetchIntake = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await fetch(`/api/warehouse/intakes/${id}`)
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || "Failed to load intake")
      }
      const data = await res.json()
      setIntake(data.intake)
      setWeighbridge(Array.isArray(data.weighbridge) ? data.weighbridge : [])
      setBatches(Array.isArray(data.batches) ? data.batches : [])
    } catch (e: any) {
      setError(e?.message || "Failed to load intake")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (id) fetchIntake()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const lastNetWeight = useMemo(() => {
    if (weighbridge.length === 0) return null
    const r = weighbridge[0]
    return { net: Number(r.netWeight || 0), unit: r.unit || "kg" }
  }, [weighbridge])

  const captureGps = async () => {
    if (!("geolocation" in navigator)) {
      setGpsStatus("Geolocation not supported")
      return
    }
    setGpsStatus("Capturing location…")
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy })
        setGpsStatus(`Captured (${Math.round(pos.coords.accuracy)}m)`)
      },
      (err) => {
        setGps(null)
        setGpsStatus(err.message || "Failed to capture GPS")
      },
      { enableHighAccuracy: true, timeout: 15000 }
    )
  }

  const submitWeighbridge = async () => {
    if (!wbNet.trim()) {
      toast({ title: "Missing net weight", description: "Enter net weight", variant: "destructive" })
      return
    }
    try {
      setSavingWb(true)
      const form = new FormData()
      form.append("ticketNumber", wbTicketNumber)
      form.append("vehiclePlate", wbVehiclePlate)
      form.append("grossWeight", wbGross)
      form.append("tareWeight", wbTare)
      form.append("netWeight", wbNet)
      form.append("unit", wbUnit)
      form.append("capturedAt", new Date().toISOString())
      if (gps) {
        form.append("lat", String(gps.lat))
        form.append("lng", String(gps.lng))
        if (gps.accuracy != null) form.append("accuracy", String(gps.accuracy))
      }
      if (wbFile) form.append("file", wbFile)

      const res = await fetch(`/api/warehouse/intakes/${id}/weighbridge`, { method: "POST", body: form })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || "Failed to save weighbridge record")
      }
      toast({ title: "Saved", description: "Weighbridge record saved" })
      setWbFile(null)
      fetchIntake()
    } catch (e: any) {
      toast({ title: "Error", description: e?.message || "Failed to save weighbridge record", variant: "destructive" })
    } finally {
      setSavingWb(false)
    }
  }

  const generateBatchWeights = () => {
    const n = Math.max(1, Number(batchCount) || 1)
    const net = lastNetWeight?.net || 0
    const each = n > 0 ? net / n : 0
    const weights = Array.from({ length: n }).map(() => (each ? each.toFixed(2) : "0.00"))
    setBatchWeights(weights)
  }

  const createBatches = async () => {
    if (batchWeights.length === 0) {
      toast({ title: "No batches", description: "Generate batches first", variant: "destructive" })
      return
    }
    try {
      setCreatingBatches(true)
      const res = await fetch(`/api/warehouse/intakes/${id}/batches`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batches: batchWeights.map((w) => ({ netWeight: w, unit: lastNetWeight?.unit || "kg" })),
        }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || "Failed to create batches")
      }
      toast({ title: "Created", description: "Batches created" })
      fetchIntake()
    } catch (e: any) {
      toast({ title: "Error", description: e?.message || "Failed to create batches", variant: "destructive" })
    } finally {
      setCreatingBatches(false)
    }
  }

  if (loading) return <LoadingSkeleton />
  if (error) return <ErrorState title="Failed to load intake" description={error} onRetry={fetchIntake} />
  if (!intake) return <ErrorState title="Not found" description="Intake not found" />

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Button variant="outline" onClick={() => router.push("/warehouse/intakes")}>
            ← Back
          </Button>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mt-4">{intake.intakeNumber}</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            {intake.commodity} • <StatusBadge status={intake.status} />
          </p>
        </div>
        <Button variant="outline" onClick={fetchIntake}>
          <RefreshCcw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Intake Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Commodity</span>
                <span className="font-medium">{intake.commodity}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Warehouse</span>
                <span className="font-medium">{intake.warehouseId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Producer</span>
                <span className="font-medium">{intake.producerId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Contract</span>
                <span className="font-medium">{intake.contractId || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Received</span>
                <span className="font-medium">{new Date(intake.receivedAt).toLocaleString()}</span>
              </div>
              {intake.notes && (
                <div className="pt-2 border-t">
                  <p className="text-slate-600">Notes</p>
                  <p className="text-slate-900 dark:text-slate-100">{intake.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Weighbridge</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {weighbridge.length === 0 ? (
                <div className="text-sm text-slate-600">No weighbridge record yet.</div>
              ) : (
                <EnhancedTable
                  columns={[
                    { header: "Weighed At", accessor: "weighedAt", render: (v) => new Date(v).toLocaleString() },
                    { header: "Net", accessor: "netWeight", render: (v, row) => `${v} ${row.unit}` },
                    { header: "Ticket", accessor: "ticketNumber", render: (v) => v || "—" },
                    { header: "Vehicle", accessor: "vehiclePlate", render: (v) => v || "—" },
                  ]}
                  data={weighbridge}
                  searchable={false}
                  filterable={false}
                  pagination={true}
                  pageSize={5}
                  exportFilename="weighbridge-records"
                />
              )}

              {canCaptureWeighbridge && (
                <div className="rounded-lg border border-slate-200 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-slate-700">
                      <MapPin className="h-4 w-4" />
                      {gpsStatus}
                      {gps && (
                        <span className="text-xs text-slate-500">
                          ({gps.lat.toFixed(5)},{gps.lng.toFixed(5)})
                        </span>
                      )}
                    </div>
                    <Button variant="outline" size="sm" onClick={captureGps}>
                      <MapPin className="h-4 w-4 mr-2" />
                      Capture GPS
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Ticket Number</Label>
                      <Input value={wbTicketNumber} onChange={(e) => setWbTicketNumber(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Vehicle Plate</Label>
                      <Input value={wbVehiclePlate} onChange={(e) => setWbVehiclePlate(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Gross Weight</Label>
                      <Input type="number" step="0.01" value={wbGross} onChange={(e) => setWbGross(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Tare Weight</Label>
                      <Input type="number" step="0.01" value={wbTare} onChange={(e) => setWbTare(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Net Weight *</Label>
                      <Input type="number" step="0.01" value={wbNet} onChange={(e) => setWbNet(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Unit</Label>
                      <Input value={wbUnit} onChange={(e) => setWbUnit(e.target.value)} placeholder="kg" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Ticket Photo/PDF (optional)</Label>
                    <Input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={(e) => setWbFile(e.target.files?.[0] || null)}
                    />
                  </div>

                  <Button onClick={submitWeighbridge} disabled={savingWb}>
                    <Scale className="h-4 w-4 mr-2" />
                    {savingWb ? "Saving…" : "Save Weighbridge Record"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Batches</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {batches.length === 0 ? (
                <div className="text-sm text-slate-600">No batches created yet.</div>
              ) : (
                <EnhancedTable
                  columns={[
                    { header: "Batch #", accessor: "batchNumber" },
                    { header: "Status", accessor: "status", render: (v) => <StatusBadge status={v} /> },
                    { header: "Net", accessor: "netWeight", render: (v, row) => `${v} ${row.unit}` },
                    { header: "QR", accessor: "qrPayload", render: (v) => <span className="font-mono text-xs">{String(v).slice(0, 28)}…</span> },
                    {
                      header: "Actions",
                      accessor: "id",
                      sortable: false,
                      render: (bid) => (
                        <Button variant="outline" size="sm" onClick={() => router.push(`/warehouse/batches/${bid}`)}>
                          View
                        </Button>
                      ),
                    },
                  ]}
                  data={batches}
                  searchable={true}
                  searchPlaceholder="Search batches…"
                  pagination={true}
                  pageSize={5}
                  onRowClick={(row) => router.push(`/warehouse/batches/${row.id}`)}
                  exportFilename="intake-batches"
                />
              )}

              {canCreateBatches && (
                <div className="rounded-lg border border-slate-200 p-4 space-y-4">
                  <p className="text-sm text-slate-700">
                    Generate QR-tracked batches. Tip: capture a weighbridge record first so net weight can be split.
                  </p>
                  <div className="flex flex-col md:flex-row gap-3 md:items-end">
                    <div className="space-y-2">
                      <Label>Batch count</Label>
                      <Input
                        type="number"
                        min={1}
                        value={batchCount}
                        onChange={(e) => setBatchCount(Number(e.target.value))}
                      />
                    </div>
                    <Button type="button" variant="outline" onClick={generateBatchWeights} disabled={!lastNetWeight}>
                      <PackagePlus className="h-4 w-4 mr-2" />
                      Split from last weighbridge
                    </Button>
                  </div>

                  {batchWeights.length > 0 && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {batchWeights.map((w, idx) => (
                          <div key={idx} className="space-y-1">
                            <Label>Batch {idx + 1} net</Label>
                            <Input
                              type="number"
                              step="0.01"
                              value={w}
                              onChange={(e) => {
                                const next = [...batchWeights]
                                next[idx] = e.target.value
                                setBatchWeights(next)
                              }}
                            />
                          </div>
                        ))}
                      </div>
                      <Button onClick={createBatches} disabled={creatingBatches}>
                        {creatingBatches ? "Creating…" : "Create Batches"}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Next Steps</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-700">
              <p>1) Capture weighbridge weights (net is required).</p>
              <p>2) Generate batches (each gets a unique QR payload).</p>
              <p>3) Allocate batches to shipments from the batch detail screen.</p>
              <Button variant="outline" className="w-full mt-2" onClick={() => router.push("/warehouse/batches")}>
                Go to Batches
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

