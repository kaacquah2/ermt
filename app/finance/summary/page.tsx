"use client"

import { useState, useEffect } from "react"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { DollarSign, TrendingUp, TrendingDown, FileText, CreditCard } from "lucide-react"

interface FinancialSummary {
  invoices: {
    byStatus: Array<{
      status: string
      count: number
      totalAmount: number
    }>
  }
  revenue: {
    total: number
    outstanding: number
    recent: {
      amount: number
      count: number
    }
  }
  payments: {
    byMethod: Array<{
      method: string
      total: number
      count: number
    }>
  }
}

export default function FinanceSummaryPage() {
  const [summary, setSummary] = useState<FinancialSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()

  const fetchSummary = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch("/api/dashboard/financial-summary")
      if (response.ok) {
        const data = await response.json()
        setSummary(data)
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || "Failed to load financial summary")
        toast({
          title: "Error",
          description: errorData.error || "Failed to load financial summary",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching financial summary:", error)
      setError("Failed to load financial summary")
      toast({
        title: "Error",
        description: "Failed to load financial summary",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSummary()
  }, [])

  // Auto-refresh every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchSummary()
    }, 60000)
    return () => clearInterval(interval)
  }, [])

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={4} />
  }

  if (error) {
    return <ErrorState title="Failed to load financial summary" description={error} onRetry={fetchSummary} />
  }

  if (!summary) {
    return null
  }

  const totalInvoices = summary.invoices.byStatus.reduce((sum, s) => sum + s.count, 0)
  const totalInvoiceAmount = summary.invoices.byStatus.reduce((sum, s) => sum + s.totalAmount, 0)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Financial Summary</h1>
        <p className="text-slate-600 mt-1">Executive financial overview</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">
              ${summary.revenue.total.toLocaleString()}
            </div>
            <p className="text-xs text-slate-500 mt-1">From paid invoices</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <TrendingDown className="h-4 w-4" />
              Outstanding
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-orange-600">
              ${summary.revenue.outstanding.toLocaleString()}
            </div>
            <p className="text-xs text-slate-500 mt-1">Pending payments</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Recent Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">
              ${summary.revenue.recent.amount.toLocaleString()}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {summary.revenue.recent.count} payments (last 30 days)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Total Invoices
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {totalInvoices}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              ${totalInvoiceAmount.toLocaleString()} total value
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Invoices by Status */}
      <Card>
        <CardHeader>
          <CardTitle>Invoices by Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {summary.invoices.byStatus.map((status) => (
              <div key={status.status} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                <div>
                  <p className="font-medium capitalize">{status.status.replace("-", " ")}</p>
                  <p className="text-sm text-slate-600">{status.count} invoices</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold">${status.totalAmount.toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Payments by Method */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Payments by Method
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {summary.payments.byMethod.map((method) => (
              <div key={method.method} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                <div>
                  <p className="font-medium">{method.method}</p>
                  <p className="text-sm text-slate-600">{method.count} transactions</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold">${method.total.toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
