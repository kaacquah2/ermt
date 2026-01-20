"use client"

import { useState, useEffect } from "react"
import { StatCard } from "@/components/stat-card"
import { useApi } from "@/hooks/use-api"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { Download, RefreshCw, TrendingUp, TrendingDown, DollarSign, Package, Ship } from "lucide-react"
import { RevenueTrendChart } from "@/components/charts/revenue-trend-chart"
import { ShipmentsTrendChart } from "@/components/charts/shipments-trend-chart"
import { CommodityPieChart } from "@/components/charts/commodity-pie-chart"
import { DestinationBarChart } from "@/components/charts/destination-bar-chart"
import { ShipmentMapVisualization } from "@/components/charts/shipment-map-visualization"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface ContractsSummary {
  byStatus: Array<{ status: string; count: number; totalValue: number }>
  byCommodity: Array<{ commodity: string; count: number; totalValue: number }>
  totalValue: number
}

interface ShipmentsSummary {
  byStatus: Array<{ status: string; count: number; totalQuantity: number }>
  byCommodity: Array<{ commodity: string; count: number; totalQuantity: number }>
  totalQuantity: number
}

interface FinancialSummary {
  invoices: {
    byStatus: Array<{ status: string; count: number; totalAmount: number }>
  }
  revenue: {
    total: number
    outstanding: number
    recent: { amount: number; count: number }
  }
  payments: {
    byMethod: Array<{ method: string; total: number; count: number }>
  }
}

export default function ReportsPage() {
  const { toast } = useToast()
  const [onTimeRate, setOnTimeRate] = useState<number>(0)
  const [allContracts, setAllContracts] = useState<any[]>([])
  const [allShipments, setAllShipments] = useState<any[]>([])
  const [allInvoices, setAllInvoices] = useState<any[]>([])
  const [allPayments, setAllPayments] = useState<any[]>([])
  const [dateRange, setDateRange] = useState<string>("30")

  // Fetch contracts summary with polling every 30 seconds
  const {
    data: contractsSummary,
    loading: contractsLoading,
    error: contractsError,
    refetch: refetchContracts,
  } = useApi<ContractsSummary>({
    url: "/api/dashboard/contracts-summary",
    refetchInterval: 30000, // Poll every 30 seconds
  })

  // Fetch shipments summary with polling
  const {
    data: shipmentsSummary,
    loading: shipmentsLoading,
    error: shipmentsError,
    refetch: refetchShipments,
  } = useApi<ShipmentsSummary>({
    url: "/api/dashboard/shipments-summary",
    refetchInterval: 30000,
  })

  // Fetch financial summary
  const {
    data: financialSummary,
    loading: financialLoading,
    error: financialError,
    refetch: refetchFinancial,
  } = useApi<FinancialSummary>({
    url: `/api/dashboard/financial-summary?days=${dateRange}`,
    refetchInterval: 30000,
  })

  // Fetch all data for charts
  useEffect(() => {
    const fetchChartData = async () => {
      try {
        const [contractsRes, shipmentsRes, invoicesRes, paymentsRes] = await Promise.all([
          fetch("/api/contracts"),
          fetch("/api/shipments"),
          fetch("/api/invoices"),
          fetch("/api/payments"),
        ])

        if (contractsRes.ok) {
          const data = await contractsRes.json()
          setAllContracts(data)
        }
        if (shipmentsRes.ok) {
          const data = await shipmentsRes.json()
          setAllShipments(data)
        }
        if (invoicesRes.ok) {
          const data = await invoicesRes.json()
          setAllInvoices(data)
        }
        if (paymentsRes.ok) {
          const data = await paymentsRes.json()
          setAllPayments(data)
        }
      } catch (error) {
        console.error("Error fetching chart data:", error)
      }
    }

    fetchChartData()
  }, [])

  // Fetch general stats
  const {
    data: generalStats,
    loading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useApi<{
    contracts: { total: number; active: number; recent: number }
    shipments: { total: number; inTransit: number }
    financial: { totalInvoices: number; paidInvoices: number; totalRevenue: number; outstandingAmount: number }
    entities: { producers: number; buyers: number }
  }>({
    url: `/api/dashboard/stats?days=${dateRange}`,
    refetchInterval: 30000,
  })

  // Calculate on-time delivery rate
  useEffect(() => {
    if (shipmentsSummary) {
      const delivered = shipmentsSummary.byStatus.find((s) => s.status === "delivered")?.count || 0
      const total = shipmentsSummary.byStatus.reduce((sum, s) => sum + s.count, 0)
      const rate = total > 0 ? (delivered / total) * 100 : 0
      setOnTimeRate(rate)
    }
  }, [shipmentsSummary])

  // Handle errors
  useEffect(() => {
    if (contractsError || shipmentsError || financialError || statsError) {
      const error = contractsError || shipmentsError || financialError || statsError
      toast({
        title: "Error loading reports",
        description: error?.message || "Failed to load some report data",
        variant: "destructive",
      })
    }
  }, [contractsError, shipmentsError, financialError, statsError, toast])

  const loading = contractsLoading || shipmentsLoading || financialLoading || statsLoading
  const completedContracts = contractsSummary?.byStatus.find((s) => s.status === "completed")?.count || 0
  const totalValue = contractsSummary?.totalValue || 0
  const totalShipments = shipmentsSummary?.byStatus.reduce((sum, s) => sum + s.count, 0) || 0

  const handleRefresh = async () => {
    await Promise.all([
      refetchContracts(),
      refetchShipments(),
      refetchFinancial(),
      refetchStats(),
    ])
    toast({
      title: "Refreshed",
      description: "Report data has been refreshed",
    })
  }

  const handleExport = async () => {
    try {
      const response = await fetch("/api/export/csv?type=reports")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `reports-${new Date().toISOString().split("T")[0]}.csv`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
        toast({
          title: "Success",
          description: "Report exported successfully",
        })
      } else {
        toast({
          title: "Error",
          description: "Failed to export report",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error exporting report:", error)
      toast({
        title: "Error",
        description: "Failed to export report",
        variant: "destructive",
      })
    }
  }

  if (loading && !contractsSummary && !shipmentsSummary && !financialSummary && !generalStats) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Reports & Analytics</h1>
          <p className="text-slate-600 mt-1">Executive reports and business intelligence</p>
        </div>
        <LoadingSkeleton.TableSkeleton rows={5} columns={4} />
      </div>
    )
  }

  const hasError = contractsError || shipmentsError || financialError || statsError
  if (hasError && !contractsSummary && !shipmentsSummary && !financialSummary && !generalStats) {
    return (
      <ErrorState
        title="Failed to load reports"
        description="Unable to load report data. Please try again."
        onRetry={handleRefresh}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Reports & Analytics</h1>
          <p className="text-slate-600 mt-1">Executive reports and business intelligence</p>
        </div>
        <div className="flex gap-2">
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
              <SelectItem value="365">Last year</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={handleExport} variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={handleRefresh} variant="outline" disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Refreshing..." : "Refresh"}
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Total Contract Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {loading ? "..." : `$${(totalValue / 1000000).toFixed(1)}M`}
            </div>
            <p className="text-xs text-slate-500 mt-1">All contracts</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <Package className="h-4 w-4" />
              Completed Contracts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">
              {loading ? "..." : completedContracts}
            </div>
            <p className="text-xs text-slate-500 mt-1">Finished contracts</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <Ship className="h-4 w-4" />
              Total Shipments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">
              {loading ? "..." : totalShipments}
            </div>
            <p className="text-xs text-slate-500 mt-1">All shipments</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              On-Time Delivery
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">
              {loading ? "..." : `${onTimeRate.toFixed(1)}%`}
            </div>
            <p className="text-xs text-slate-500 mt-1">Delivery success rate</p>
          </CardContent>
        </Card>
      </div>

      {/* Additional Stats from General Stats API */}
      {generalStats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">Active Contracts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{generalStats.contracts.active}</div>
              <p className="text-xs text-slate-500 mt-1">Currently active</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">In Transit</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{generalStats.shipments.inTransit}</div>
              <p className="text-xs text-slate-500 mt-1">Shipments in transit</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">Total Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                ${(generalStats.financial.totalRevenue / 1000000).toFixed(2)}M
              </div>
              <p className="text-xs text-slate-500 mt-1">From paid invoices</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">Outstanding</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">
                ${(generalStats.financial.outstandingAmount / 1000000).toFixed(2)}M
              </div>
              <p className="text-xs text-slate-500 mt-1">Pending payments</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Shipment Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Shipment Status Overview</CardTitle>
          </CardHeader>
          <CardContent>
          {shipmentsLoading && !shipmentsSummary ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-8" />
              ))}
            </div>
          ) : shipmentsSummary?.byStatus.length ? (
            <div className="space-y-3">
              {shipmentsSummary.byStatus.map((status) => {
                const total = shipmentsSummary.byStatus.reduce((sum, s) => sum + s.count, 0)
                const percentage = total > 0 ? (status.count / total) * 100 : 0
                return (
                  <div key={status.status} className="flex items-center justify-between">
                    <span className="text-sm text-slate-600 capitalize">{status.status.replace("-", " ")}</span>
                    <div className="flex items-center gap-3">
                      <div className="w-24 bg-slate-100 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium text-slate-900">{status.count}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No shipment data available</p>
          )}
          </CardContent>
        </Card>

        {/* Export Trend by Commodity */}
        <Card>
          <CardHeader>
            <CardTitle>Exports by Commodity Type</CardTitle>
          </CardHeader>
          <CardContent>
          {contractsLoading && !contractsSummary ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-8" />
              ))}
            </div>
          ) : contractsSummary?.byCommodity.length ? (
            <div className="space-y-3">
              {contractsSummary.byCommodity.map((commodity) => (
                <div key={commodity.commodity} className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">{commodity.commodity}</span>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-sm font-medium text-slate-900">
                        ${(commodity.totalValue / 1000000).toFixed(2)}M
                      </p>
                      <p className="text-xs text-slate-500">{commodity.count} contracts</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No commodity data available</p>
          )}
          </CardContent>
        </Card>
      </div>

      {/* Financial Overview */}
      {financialSummary && (
        <Card>
          <CardHeader>
            <CardTitle>Financial Overview</CardTitle>
          </CardHeader>
          <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-slate-600 mb-1">Total Revenue</p>
              <p className="text-2xl font-bold text-slate-900">
                ${(financialSummary.revenue.total / 1000000).toFixed(2)}M
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-600 mb-1">Outstanding</p>
              <p className="text-2xl font-bold text-amber-600">
                ${(financialSummary.revenue.outstanding / 1000000).toFixed(2)}M
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-600 mb-1">Recent Payments</p>
              <p className="text-2xl font-bold text-green-600">
                ${(financialSummary.revenue.recent.amount / 1000000).toFixed(2)}M
              </p>
              <p className="text-xs text-slate-500 mt-1">{financialSummary.revenue.recent.count} payments</p>
            </div>
          </div>
          </CardContent>
        </Card>
      )}

      {/* Invoices by Status */}
      {financialSummary && financialSummary.invoices.byStatus.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Invoices by Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {financialSummary.invoices.byStatus.map((status) => {
                const total = financialSummary.invoices.byStatus.reduce(
                  (sum, s) => sum + s.totalAmount,
                  0
                )
                const percentage = total > 0 ? (status.totalAmount / total) * 100 : 0
                return (
                  <div key={status.status} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div>
                      <p className="font-medium capitalize">{status.status.replace("-", " ")}</p>
                      <p className="text-sm text-slate-600">{status.count} invoices</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="w-32 bg-slate-200 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <div className="text-right w-24">
                        <p className="font-semibold">${(status.totalAmount / 1000).toFixed(0)}K</p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payments by Method */}
      {financialSummary && financialSummary.payments.byMethod.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Payments by Method</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {financialSummary.payments.byMethod.map((method) => (
                <div key={method.method} className="p-4 bg-slate-50 rounded-lg">
                  <p className="font-medium text-slate-900">{method.method}</p>
                  <p className="text-2xl font-bold text-blue-600 mt-2">
                    ${(method.total / 1000).toFixed(0)}K
                  </p>
                  <p className="text-sm text-slate-600 mt-1">{method.count} transactions</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Trend Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Revenue Trend Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueTrendChart invoices={allInvoices} payments={allPayments} />
          </CardContent>
        </Card>

        {/* Shipments Trend Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Shipments Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <ShipmentsTrendChart shipments={allShipments} />
          </CardContent>
        </Card>
      </div>

      {/* Commodity and Destination Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Commodity Distribution Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Commodity Distribution (by Value)</CardTitle>
          </CardHeader>
          <CardContent>
            <CommodityPieChart contracts={allContracts} type="value" />
          </CardContent>
        </Card>

        {/* Export Destinations Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Export Destinations (by Value)</CardTitle>
          </CardHeader>
          <CardContent>
            <DestinationBarChart contracts={allContracts} type="value" />
          </CardContent>
        </Card>
      </div>

      {/* Shipment Map Visualization */}
      {allShipments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Active Shipments Map</CardTitle>
          </CardHeader>
          <CardContent>
            <ShipmentMapVisualization shipments={allShipments} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
