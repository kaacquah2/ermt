"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { PrintView } from "@/components/print-view"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { Button } from "@/components/ui/button"

type CustomsDeclaration = {
  declarationNumber: string
  status: string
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
  createdAt?: string | null
}

export default function CustomsDeclarationPrintPage() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<CustomsDeclaration | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await fetch(`/api/exports/cases/${id}/customs-declaration`)
        if (!res.ok) {
          const j = await res.json().catch(() => ({}))
          throw new Error(j?.error || "Failed to load customs declaration")
        }
        const j = await res.json()
        if (!j) throw new Error("No customs declaration found for this case")
        setData(j)
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  if (loading) return <LoadingSkeleton.TableSkeleton rows={10} columns={2} />
  if (error) return <ErrorState title="Failed to load print view" description={error} onRetry={() => router.refresh()} />
  if (!data) return null

  return (
    <PrintView title={`Customs Declaration ${data.declarationNumber}`}>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Declaration Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-slate-500">Declaration #</div>
                <div className="font-medium">{data.declarationNumber}</div>
              </div>
              <div>
                <div className="text-slate-500">Status</div>
                <div className="font-medium">{data.status}</div>
              </div>
              <div>
                <div className="text-slate-500">HS Code</div>
                <div className="font-medium">{data.hsCode || "—"}</div>
              </div>
              <div>
                <div className="text-slate-500">Incoterms</div>
                <div className="font-medium">{data.incoterms || "—"}</div>
              </div>
              <div>
                <div className="text-slate-500">Quantity</div>
                <div className="font-medium">
                  {data.quantity || "—"} {data.unit || ""}
                </div>
              </div>
              <div>
                <div className="text-slate-500">FOB</div>
                <div className="font-medium">
                  {data.currency || "USD"} {data.fobValue || "—"}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Origin</div>
                <div className="font-medium">{data.originCountry || "Ghana"}</div>
              </div>
              <div>
                <div className="text-slate-500">Destination</div>
                <div className="font-medium">{data.destinationCountry || "—"}</div>
              </div>
              <div>
                <div className="text-slate-500">Port of Loading</div>
                <div className="font-medium">{data.portOfLoading || "—"}</div>
              </div>
              <div>
                <div className="text-slate-500">Port of Discharge</div>
                <div className="font-medium">{data.portOfDischarge || "—"}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Parties</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-slate-500">Exporter</div>
                <div className="font-medium">{data.exporterName || "—"}</div>
                <div className="text-slate-500 mt-1">TIN</div>
                <div className="font-medium">{data.exporterTin || "—"}</div>
              </div>
              <div>
                <div className="text-slate-500">Buyer</div>
                <div className="font-medium">{data.buyerName || "—"}</div>
                <div className="text-slate-500 mt-1">Country</div>
                <div className="font-medium">{data.buyerCountry || "—"}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Goods Description</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm whitespace-pre-wrap">{data.goodsDescription || "—"}</div>
          </CardContent>
        </Card>
      </div>
    </PrintView>
  )
}

