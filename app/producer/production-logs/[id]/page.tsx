"use client"

import { useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { Camera, Download, MapPin, RefreshCcw } from "lucide-react"

interface ProductionLog {
  id: string
  logDate: string
  quantity: string
  unit: string
  notes?: string | null
  contractId?: string | null
  createdAt: string
  updatedAt: string
}

interface EvidenceDoc {
  id: string
  title: string | null
  fileName: string | null
  fileSize: number | null
  mimeType: string | null
  createdAt: string
  metadata?: any
}

export default function ProductionLogDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const id = params.id as string

  const [log, setLog] = useState<ProductionLog | null>(null)
  const [evidence, setEvidence] = useState<EvidenceDoc[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const [gps, setGps] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null)
  const [gpsStatus, setGpsStatus] = useState<string>("Not captured")

  const canUseGeo = useMemo(() => typeof window !== "undefined" && "geolocation" in navigator, [])

  const fetchLog = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await fetch(`/api/producer/production-logs/${id}`)
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to load production log")
      }
      const data = await res.json()
      setLog(data.log)
      setEvidence(Array.isArray(data.evidence) ? data.evidence : [])
    } catch (e: any) {
      setError(e?.message || "Failed to load production log")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (id) fetchLog()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const captureGps = async () => {
    if (!canUseGeo) {
      setGpsStatus("Geolocation not supported in this browser")
      return
    }
    setGpsStatus("Capturing location…")
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = pos.coords
        setGps({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy })
        setGpsStatus(`Captured (${coords.accuracy ? Math.round(coords.accuracy) : "?"}m accuracy)`)
      },
      (err) => {
        setGps(null)
        setGpsStatus(err.message || "Failed to capture GPS")
      },
      { enableHighAccuracy: true, timeout: 15000 }
    )
  }

  const uploadEvidence = async (file: File) => {
    try {
      setUploading(true)
      const form = new FormData()
      form.append("file", file)
      if (gps) {
        form.append("lat", String(gps.lat))
        form.append("lng", String(gps.lng))
        if (gps.accuracy != null) form.append("accuracy", String(gps.accuracy))
      }
      form.append("capturedAt", new Date().toISOString())

      const res = await fetch(`/api/producer/production-logs/${id}/evidence`, {
        method: "POST",
        body: form,
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to upload evidence")
      }
      toast({ title: "Uploaded", description: "Evidence uploaded successfully" })
      fetchLog()
    } catch (e: any) {
      toast({
        title: "Upload failed",
        description: e?.message || "Failed to upload evidence",
        variant: "destructive",
      })
    } finally {
      setUploading(false)
    }
  }

  if (loading) return <LoadingSkeleton />
  if (error) return <ErrorState title="Failed to load production log" description={error} onRetry={fetchLog} />
  if (!log) return <ErrorState title="Not found" description="Production log not found" />

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Button variant="outline" onClick={() => router.push("/producer/production-logs")}>
            ← Back
          </Button>
          <h1 className="text-3xl font-bold text-slate-900 mt-4">Production Log</h1>
          <p className="text-slate-600 mt-1">
            {new Date(log.logDate).toLocaleDateString()} • {log.quantity} {log.unit}
          </p>
        </div>
        <Button variant="outline" onClick={fetchLog}>
          <RefreshCcw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Date</span>
                <span className="font-medium">{new Date(log.logDate).toLocaleDateString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Quantity</span>
                <span className="font-medium">
                  {log.quantity} {log.unit}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Contract</span>
                <span className="font-medium">{log.contractId ? log.contractId : "—"}</span>
              </div>
              <div className="pt-3 border-t">
                <span className="text-sm text-slate-600">Notes</span>
                <p className="mt-1 text-slate-900">{log.notes || "—"}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Evidence</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-slate-600" />
                    <span className="text-sm text-slate-700">{gpsStatus}</span>
                    {gps && (
                      <Badge variant="outline">
                        {gps.lat.toFixed(5)},{gps.lng.toFixed(5)}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Capture GPS before uploading evidence for stronger traceability.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={captureGps}>
                    <MapPin className="h-4 w-4 mr-2" />
                    Capture GPS
                  </Button>
                  <label className="inline-flex">
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      disabled={uploading}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) uploadEvidence(file)
                        e.currentTarget.value = ""
                      }}
                    />
                    <Button type="button" disabled={uploading}>
                      <Camera className="h-4 w-4 mr-2" />
                      {uploading ? "Uploading…" : "Add Photo"}
                    </Button>
                  </label>
                </div>
              </div>

              {evidence.length === 0 ? (
                <div className="text-sm text-slate-600">No evidence uploaded yet.</div>
              ) : (
                <div className="space-y-3">
                  {evidence.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{doc.fileName || doc.title || doc.id}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(doc.createdAt).toLocaleString()}
                          {doc.metadata?.gps?.lat && doc.metadata?.gps?.lng
                            ? ` • GPS: ${Number(doc.metadata.gps.lat).toFixed(5)},${Number(doc.metadata.gps.lng).toFixed(
                                5
                              )}`
                            : ""}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.open(`/api/documents/${doc.id}/download`, "_blank")}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Download
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Audit</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <div>
                <p className="text-slate-600">Created</p>
                <p className="font-medium">{new Date(log.createdAt).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-slate-600">Updated</p>
                <p className="font-medium">{new Date(log.updatedAt).toLocaleString()}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

