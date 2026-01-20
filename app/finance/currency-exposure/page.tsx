"use client"

import { useState, useEffect } from "react"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { TrendingUp, TrendingDown, DollarSign, AlertTriangle } from "lucide-react"
import { Badge } from "@/components/ui/badge"

interface CurrencyExposure {
  currency: string
  totalInvoiced: number
  totalPaid: number
  outstanding: number
  contracts: number
  invoices: number
  avgExchangeRate?: number
}

export default function CurrencyExposurePage() {
  const [exposure, setExposure] = useState<CurrencyExposure[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    fetchCurrencyExposure()
  }, [])

  const fetchCurrencyExposure = async () => {
    try {
      setLoading(true)
      setError(null)

      // Fetch invoices and contracts
      const [invoicesResponse, contractsResponse] = await Promise.all([
        fetch("/api/invoices"),
        fetch("/api/contracts"),
      ])

      if (!invoicesResponse.ok || !contractsResponse.ok) {
        throw new Error("Failed to fetch data")
      }

      const invoices = await invoicesResponse.json()
      const contracts = await contractsResponse.json()

      // Calculate exposure by currency
      const exposureMap = new Map<string, CurrencyExposure>()

      // Process invoices
      invoices.forEach((inv: any) => {
        const currency = inv.currency || "USD"
        if (!exposureMap.has(currency)) {
          exposureMap.set(currency, {
            currency,
            totalInvoiced: 0,
            totalPaid: 0,
            outstanding: 0,
            contracts: 0,
            invoices: 0,
            avgExchangeRate: 0,
          })
        }

        const exp = exposureMap.get(currency)!
        exp.totalInvoiced += parseFloat(inv.amount || "0")
        exp.totalPaid += parseFloat(inv.paidAmount || "0")
        exp.outstanding += parseFloat(inv.amount || "0") - parseFloat(inv.paidAmount || "0")
        exp.invoices += 1
        if (inv.exchangeRate) {
          const rate = parseFloat(inv.exchangeRate)
          exp.avgExchangeRate = exp.avgExchangeRate
            ? (exp.avgExchangeRate + rate) / 2
            : rate
        }
      })

      // Process contracts
      contracts.forEach((contract: any) => {
        const currency = contract.currency || "USD"
        if (!exposureMap.has(currency)) {
          exposureMap.set(currency, {
            currency,
            totalInvoiced: 0,
            totalPaid: 0,
            outstanding: 0,
            contracts: 0,
            invoices: 0,
          })
        }
        exposureMap.get(currency)!.contracts += 1
      })

      // Convert to array and sort by outstanding amount
      const exposureArray = Array.from(exposureMap.values()).sort(
        (a, b) => b.outstanding - a.outstanding
      )

      setExposure(exposureArray)
    } catch (error) {
      console.error("Error fetching currency exposure:", error)
      setError("Failed to load currency exposure")
      toast({
        title: "Error",
        description: "Failed to load currency exposure",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  // Calculate risk levels
  const getRiskLevel = (outstanding: number, currency: string) => {
    if (currency === "USD") return "low" // USD is typically low risk
    if (outstanding > 1000000) return "high"
    if (outstanding > 500000) return "medium"
    return "low"
  }

  const getRiskBadge = (risk: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      low: "default",
      medium: "secondary",
      high: "destructive",
    }
    return (
      <Badge variant={variants[risk] || "default"} className="capitalize">
        {risk} Risk
      </Badge>
    )
  }

  // Calculate totals
  const totalExposure = exposure.reduce((sum, e) => sum + e.outstanding, 0)
  const highRiskExposure = exposure
    .filter((e) => getRiskLevel(e.outstanding, e.currency) === "high")
    .reduce((sum, e) => sum + e.outstanding, 0)

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={4} />
  }

  if (error) {
    return <ErrorState title="Failed to load currency exposure" description={error} onRetry={fetchCurrencyExposure} />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Currency Exposure</h1>
        <p className="text-slate-600 mt-1">Monitor currency risk and exposure across all transactions</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Exposure</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalExposure.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <p className="text-xs text-slate-500 mt-1">Outstanding across all currencies</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">High Risk Exposure</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              ${highRiskExposure.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">Requires attention</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Currencies</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{exposure.length}</div>
            <p className="text-xs text-slate-500 mt-1">Active currencies</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Invoiced</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              ${exposure.reduce((sum, e) => sum + e.totalInvoiced, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">All currencies</p>
          </CardContent>
        </Card>
      </div>

      {/* Currency Exposure Table */}
      {exposure.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <p className="text-slate-600">No currency exposure data available</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {exposure.map((exp) => {
            const risk = getRiskLevel(exp.outstanding, exp.currency)
            const paidPercentage = exp.totalInvoiced > 0
              ? (exp.totalPaid / exp.totalInvoiced) * 100
              : 0

            return (
              <Card key={exp.currency} className={risk === "high" ? "border-red-200" : ""}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <DollarSign className="h-5 w-5" />
                        {exp.currency}
                        {getRiskBadge(risk)}
                      </CardTitle>
                    </div>
                    {risk === "high" && (
                      <AlertTriangle className="h-5 w-5 text-red-600" />
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div>
                      <p className="text-sm text-slate-600">Total Invoiced</p>
                      <p className="text-lg font-bold">
                        {exp.currency} {exp.totalInvoiced.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Total Paid</p>
                      <p className="text-lg font-bold text-green-600">
                        {exp.currency} {exp.totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Outstanding</p>
                      <p className={`text-lg font-bold ${risk === "high" ? "text-red-600" : risk === "medium" ? "text-orange-600" : "text-slate-900"}`}>
                        {exp.currency} {exp.outstanding.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Payment Rate</p>
                      <div className="flex items-center gap-2">
                        {paidPercentage >= 80 ? (
                          <TrendingUp className="h-4 w-4 text-green-600" />
                        ) : paidPercentage < 50 ? (
                          <TrendingDown className="h-4 w-4 text-red-600" />
                        ) : null}
                        <p className="text-lg font-bold">{paidPercentage.toFixed(1)}%</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Transactions</p>
                      <p className="text-lg font-bold">
                        {exp.contracts} contracts, {exp.invoices} invoices
                      </p>
                      {exp.avgExchangeRate && (
                        <p className="text-xs text-slate-500 mt-1">
                          Avg Rate: {exp.avgExchangeRate.toFixed(4)}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Risk Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Risk Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg border border-red-200">
              <div>
                <p className="font-medium text-red-900">High Risk Exposure</p>
                <p className="text-sm text-red-700">
                  {exposure.filter((e) => getRiskLevel(e.outstanding, e.currency) === "high").length} currencies
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-red-600">
                  ${highRiskExposure.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-orange-50 rounded-lg border border-orange-200">
              <div>
                <p className="font-medium text-orange-900">Medium Risk Exposure</p>
                <p className="text-sm text-orange-700">
                  {exposure.filter((e) => getRiskLevel(e.outstanding, e.currency) === "medium").length} currencies
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-orange-600">
                  ${exposure
                    .filter((e) => getRiskLevel(e.outstanding, e.currency) === "medium")
                    .reduce((sum, e) => sum + e.outstanding, 0)
                    .toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border border-green-200">
              <div>
                <p className="font-medium text-green-900">Low Risk Exposure</p>
                <p className="text-sm text-green-700">
                  {exposure.filter((e) => getRiskLevel(e.outstanding, e.currency) === "low").length} currencies
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-green-600">
                  ${exposure
                    .filter((e) => getRiskLevel(e.outstanding, e.currency) === "low")
                    .reduce((sum, e) => sum + e.outstanding, 0)
                    .toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
