"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { usePermissions } from "@/hooks/use-permissions"
import { useToast } from "@/hooks/use-toast"

type StepStatus = "pending" | "completed" | "rejected" | "requires_changes"

type ExportCaseDetails = {
  id: string
  caseNumber: string
  status: string
  contractId: string
  contractNumber: string
  commodity: string
  destination: string
  shipmentId?: string | null
  shipmentNumber?: string | null
  shipmentStatus?: string | null
  exporterName: string
  steps: Array<{ id: string; step: string; status: StepStatus; notes?: string | null }>
}

type ChecklistPayload = {
  requiredMissingCount: number
  checklist: Array<{
    id: string
    label: string
    required: boolean
    satisfied: boolean
    matchingDocuments: Array<{ id: string; type: string; status: string; title: string | null }>
  }>
}

export default function ExportCaseDetailPage() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const router = useRouter()
  const { toast } = useToast()
  const { has } = usePermissions()

  const [data, setData] = useState<ExportCaseDetails | null>(null)
  const [checklist, setChecklist] = useState<ChecklistPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchAll = async () => {
    try {
      setLoading(true)
      setError(null)
      const [caseRes, checklistRes] = await Promise.all([fetch(`/api/exports/cases/${id}`), fetch(`/api/exports/cases/${id}/checklist`)])
      if (!caseRes.ok) {
        const j = await caseRes.json().catch(() => ({}))
        throw new Error(j?.error || "Failed to load export case")
      }
      if (!checklistRes.ok) {
        const j = await checklistRes.json().catch(() => ({}))
        throw new Error(j?.error || "Failed to load checklist")
      }
      setData(await caseRes.json())
      setChecklist(await checklistRes.json())
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load export case")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAll()
  }, [id])

  const completeStep = async (step: string) => {
    try {
      const res = await fetch(`/api/exports/cases/${id}/steps`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step, status: "completed" }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j?.error || "Failed to complete step")
      }
      toast({ title: "Step completed", description: step.replace(/_/g, " ") })
      await fetchAll()
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Failed to complete step", variant: "destructive" })
    }
  }

  if (loading) return <LoadingSkeleton.TableSkeleton rows={8} columns={3} />
  if (error) return <ErrorState title="Failed to load export case" description={error} onRetry={fetchAll} />
  if (!data) return null

  const stepOrder = [
    "registration_verification",
    "contract_validation",
    "permits_certificates_checklist",
    "customs_declaration",
    "port_shipping_clearance",
    "final_export_release_gate",
  ]
  const sortedSteps = [...data.steps].sort((a, b) => stepOrder.indexOf(a.step as any) - stepOrder.indexOf(b.step as any))

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">{data.caseNumber}</h1>
          <p className="text-slate-600 dark:text-slate-400">
            {data.exporterName} • {data.commodity} → {data.destination}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/exports/cases")}>
            Back
          </Button>
          <Button variant="outline" onClick={() => router.push(`/exports/cases/${id}/customs-declaration`)}>
            Customs Declaration
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Workflow Steps</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {sortedSteps.map((s) => (
              <div key={s.id} className="border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{s.step.replace(/_/g, " ")}</div>
                    <div className="text-xs text-slate-500">Status: {s.status}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        s.status === "rejected" || s.status === "requires_changes"
                          ? "destructive"
                          : s.status === "completed"
                            ? "default"
                            : "outline"
                      }
                    >
                      {s.status}
                    </Badge>
                    {has("complete-export-case-step" as any) && s.status !== "completed" && (
                      <Button size="sm" onClick={() => completeStep(s.step)}>
                        Complete
                      </Button>
                    )}
                  </div>
                </div>
                {s.notes && <div className="text-sm text-slate-600 dark:text-slate-400 mt-2">{s.notes}</div>}
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Case Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600 dark:text-slate-400">Status</span>
                <Badge variant={data.status === "blocked" ? "destructive" : data.status === "released" ? "default" : "outline"}>{data.status}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600 dark:text-slate-400">Contract</span>
                <Button variant="link" className="p-0 h-auto" onClick={() => router.push(`/contracts/${data.contractId}`)}>
                  {data.contractNumber}
                </Button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600 dark:text-slate-400">Shipment</span>
                {data.shipmentId ? (
                  <Button variant="link" className="p-0 h-auto" onClick={() => router.push(`/shipments/${data.shipmentId}`)}>
                    {data.shipmentNumber || data.shipmentId.slice(0, 8)}
                  </Button>
                ) : (
                  <span className="text-sm text-slate-400">Not linked</span>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Checklist (Document-backed)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-sm text-slate-600 dark:text-slate-400">
                Missing required: <strong>{checklist?.requiredMissingCount ?? 0}</strong>
              </div>
              <div className="space-y-2">
                {(checklist?.checklist || []).map((i) => (
                  <div key={i.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">
                        {i.label} {i.required && <span className="text-red-600">*</span>}
                      </div>
                      <div className="text-xs text-slate-500">{i.matchingDocuments.length} doc(s)</div>
                    </div>
                    <Badge variant={i.satisfied ? "default" : i.required ? "destructive" : "outline"}>
                      {i.satisfied ? "OK" : "Missing"}
                    </Badge>
                  </div>
                ))}
              </div>
              <div className="pt-2">
                <Button variant="outline" size="sm" onClick={() => router.push("/compliance/documents")}>
                  Upload / manage documents
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

