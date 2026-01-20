"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { useToast } from "@/hooks/use-toast"

type Contract = { id: string; contractNumber: string; commodity: string; destination: string }
type Company = { id: string; name: string }

export default function NewExportCasePage() {
  const router = useRouter()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [contracts, setContracts] = useState<Contract[]>([])
  const [companies, setCompanies] = useState<Company[]>([])

  const [form, setForm] = useState({
    contractId: "",
    exporterCompanyId: "",
    shipmentId: "",
    notes: "",
  })

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError(null)
        const [contractsRes, companiesRes] = await Promise.all([fetch("/api/contracts"), fetch("/api/companies")])
        if (contractsRes.ok) {
          const c = await contractsRes.json()
          setContracts(Array.isArray(c) ? c : c.contracts || c.data || [])
        }
        if (companiesRes.ok) {
          const co = await companiesRes.json()
          setCompanies(Array.isArray(co) ? co : co.companies || co.data || [])
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load form data")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const submit = async () => {
    try {
      if (!form.contractId || !form.exporterCompanyId) {
        toast({ title: "Missing fields", description: "Select a contract and exporter company.", variant: "destructive" })
        return
      }
      const res = await fetch("/api/exports/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractId: form.contractId,
          exporterCompanyId: form.exporterCompanyId,
          shipmentId: form.shipmentId || null,
          notes: form.notes || null,
        }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j?.error || "Failed to create export case")
      }
      const created = await res.json()
      toast({ title: "Created", description: "Export case created." })
      router.push(`/exports/cases/${created.id}`)
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Failed to create", variant: "destructive" })
    }
  }

  if (loading) return <LoadingSkeleton.TableSkeleton rows={8} columns={2} />
  if (error) return <ErrorState title="Failed to load form" description={error} />

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">New Export Case</h1>
          <p className="text-slate-600 dark:text-slate-400">Start a Ghana-compliant export workflow</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/exports/cases")}>
            Cancel
          </Button>
          <Button onClick={submit}>Create</Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Case Setup</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Contract</Label>
            <Select value={form.contractId} onValueChange={(v) => setForm((p) => ({ ...p, contractId: v }))}>
              <SelectTrigger>
                <SelectValue placeholder="Select contract" />
              </SelectTrigger>
              <SelectContent>
                {contracts.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.contractNumber} • {c.commodity} → {c.destination}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Exporter Company</Label>
            {companies.length > 0 ? (
              <Select value={form.exporterCompanyId} onValueChange={(v) => setForm((p) => ({ ...p, exporterCompanyId: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select company" />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <>
                <Input value={form.exporterCompanyId} onChange={(e) => setForm((p) => ({ ...p, exporterCompanyId: e.target.value }))} placeholder="Company ID" />
                <p className="text-xs text-slate-500">Company listing is restricted; paste exporterCompanyId if needed.</p>
              </>
            )}
          </div>

          <div className="space-y-2">
            <Label>Shipment (optional)</Label>
            <Input value={form.shipmentId} onChange={(e) => setForm((p) => ({ ...p, shipmentId: e.target.value }))} placeholder="Shipment ID (optional)" />
          </div>

          <div className="space-y-2 md:col-span-2">
            <Label>Notes</Label>
            <Input value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Optional notes" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

