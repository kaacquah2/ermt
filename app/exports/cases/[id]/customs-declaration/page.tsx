"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { useToast } from "@/hooks/use-toast"

type CustomsDeclaration = {
  id: string
  declarationNumber: string
  status: "draft" | "submitted" | "approved" | "rejected"
  hsCode?: string | null
  goodsDescription?: string | null
  quantity?: string | null
  unit?: string | null
  currency?: string | null
  fobValue?: string | null
  incoterms?: string | null
  originCountry?: string | null
  destinationCountry?: string | null
  portOfLoading?: string | null
  portOfDischarge?: string | null
  exporterName?: string | null
  exporterTin?: string | null
  buyerName?: string | null
  buyerCountry?: string | null
}

export default function CustomsDeclarationPage() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const router = useRouter()
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [existing, setExisting] = useState<CustomsDeclaration | null>(null)

  const [form, setForm] = useState({
    status: "draft" as CustomsDeclaration["status"],
    hsCode: "",
    goodsDescription: "",
    quantity: "",
    unit: "kg",
    currency: "USD",
    fobValue: "",
    incoterms: "FOB",
    originCountry: "Ghana",
    destinationCountry: "",
    portOfLoading: "Tema",
    portOfDischarge: "",
    exporterName: "",
    exporterTin: "",
    buyerName: "",
    buyerCountry: "",
  })

  const fetchDecl = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await fetch(`/api/exports/cases/${id}/customs-declaration`)
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j?.error || "Failed to load customs declaration")
      }
      const j = (await res.json()) as CustomsDeclaration | null
      setExisting(j)
      if (j) {
        setForm({
          status: j.status,
          hsCode: j.hsCode || "",
          goodsDescription: j.goodsDescription || "",
          quantity: j.quantity || "",
          unit: j.unit || "kg",
          currency: j.currency || "USD",
          fobValue: j.fobValue || "",
          incoterms: j.incoterms || "FOB",
          originCountry: j.originCountry || "Ghana",
          destinationCountry: j.destinationCountry || "",
          portOfLoading: j.portOfLoading || "Tema",
          portOfDischarge: j.portOfDischarge || "",
          exporterName: j.exporterName || "",
          exporterTin: j.exporterTin || "",
          buyerName: j.buyerName || "",
          buyerCountry: j.buyerCountry || "",
        })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load customs declaration")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDecl()
  }, [id])

  const save = async () => {
    try {
      const payload = {
        ...form,
        hsCode: form.hsCode || null,
        goodsDescription: form.goodsDescription || null,
        quantity: form.quantity || null,
        unit: form.unit || null,
        currency: form.currency || null,
        fobValue: form.fobValue || null,
        incoterms: form.incoterms || null,
        originCountry: form.originCountry || null,
        destinationCountry: form.destinationCountry || null,
        portOfLoading: form.portOfLoading || null,
        portOfDischarge: form.portOfDischarge || null,
        exporterName: form.exporterName || null,
        exporterTin: form.exporterTin || null,
        buyerName: form.buyerName || null,
        buyerCountry: form.buyerCountry || null,
      }

      const res = await fetch(`/api/exports/cases/${id}/customs-declaration`, {
        method: existing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j?.error || "Failed to save customs declaration")
      }
      toast({ title: "Saved", description: "Customs declaration saved." })
      await fetchDecl()
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Failed to save", variant: "destructive" })
    }
  }

  if (loading) return <LoadingSkeleton.TableSkeleton rows={10} columns={2} />
  if (error) return <ErrorState title="Failed to load customs declaration" description={error} onRetry={fetchDecl} />

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Customs Declaration</h1>
          <p className="text-slate-600 dark:text-slate-400">ICUMS-style capture + printable HTML</p>
          {existing?.declarationNumber && <p className="text-sm text-slate-500 mt-1">#{existing.declarationNumber}</p>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push(`/exports/cases/${id}`)}>
            Back
          </Button>
          <Button variant="outline" onClick={() => router.push(`/exports/cases/${id}/customs-declaration/print`)}>
            Print
          </Button>
          <Button onClick={save}>Save</Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Declaration Details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm((p) => ({ ...p, status: v as any }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">draft</SelectItem>
                <SelectItem value="submitted">submitted</SelectItem>
                <SelectItem value="approved">approved</SelectItem>
                <SelectItem value="rejected">rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>HS Code</Label>
            <Input value={form.hsCode} onChange={(e) => setForm((p) => ({ ...p, hsCode: e.target.value }))} placeholder="e.g. 1801.00" />
          </div>

          <div className="space-y-2 md:col-span-2">
            <Label>Goods description</Label>
            <Textarea value={form.goodsDescription} onChange={(e) => setForm((p) => ({ ...p, goodsDescription: e.target.value }))} />
          </div>

          <div className="space-y-2">
            <Label>Quantity</Label>
            <Input value={form.quantity} onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Unit</Label>
            <Input value={form.unit} onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))} />
          </div>

          <div className="space-y-2">
            <Label>FOB Value</Label>
            <Input value={form.fobValue} onChange={(e) => setForm((p) => ({ ...p, fobValue: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Currency</Label>
            <Input value={form.currency} onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))} />
          </div>

          <div className="space-y-2">
            <Label>Incoterms</Label>
            <Input value={form.incoterms} onChange={(e) => setForm((p) => ({ ...p, incoterms: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Origin Country</Label>
            <Input value={form.originCountry} onChange={(e) => setForm((p) => ({ ...p, originCountry: e.target.value }))} />
          </div>

          <div className="space-y-2">
            <Label>Destination Country</Label>
            <Input value={form.destinationCountry} onChange={(e) => setForm((p) => ({ ...p, destinationCountry: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Port of Loading</Label>
            <Input value={form.portOfLoading} onChange={(e) => setForm((p) => ({ ...p, portOfLoading: e.target.value }))} />
          </div>

          <div className="space-y-2">
            <Label>Port of Discharge</Label>
            <Input value={form.portOfDischarge} onChange={(e) => setForm((p) => ({ ...p, portOfDischarge: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Exporter Name</Label>
            <Input value={form.exporterName} onChange={(e) => setForm((p) => ({ ...p, exporterName: e.target.value }))} />
          </div>

          <div className="space-y-2">
            <Label>Exporter TIN</Label>
            <Input value={form.exporterTin} onChange={(e) => setForm((p) => ({ ...p, exporterTin: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label>Buyer Name</Label>
            <Input value={form.buyerName} onChange={(e) => setForm((p) => ({ ...p, buyerName: e.target.value }))} />
          </div>

          <div className="space-y-2">
            <Label>Buyer Country</Label>
            <Input value={form.buyerCountry} onChange={(e) => setForm((p) => ({ ...p, buyerCountry: e.target.value }))} />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

