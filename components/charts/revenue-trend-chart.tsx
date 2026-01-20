"use client"

import { useMemo } from "react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

interface RevenueTrendChartProps {
  invoices?: Array<{
    issueDate?: string | null
    amount: string
    status: string
  }>
  payments?: Array<{
    paymentDate?: string | null
    amount: string
  }>
}

export function RevenueTrendChart({ invoices = [], payments = [] }: RevenueTrendChartProps) {
  const chartData = useMemo(() => {
    // Group by month
    const monthlyData: Record<string, { month: string; revenue: number; payments: number }> = {}
    
    // Process invoices (revenue)
    invoices
      .filter((inv) => inv.status === "paid" && inv.issueDate)
      .forEach((inv) => {
        const date = new Date(inv.issueDate!)
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
        const monthLabel = date.toLocaleDateString("en-US", { month: "short", year: "numeric" })
        
        if (!monthlyData[monthKey]) {
          monthlyData[monthKey] = { month: monthLabel, revenue: 0, payments: 0 }
        }
        monthlyData[monthKey].revenue += parseFloat(inv.amount || "0")
      })
    
    // Process payments
    payments
      .filter((p) => p.paymentDate)
      .forEach((p) => {
        const date = new Date(p.paymentDate!)
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
        const monthLabel = date.toLocaleDateString("en-US", { month: "short", year: "numeric" })
        
        if (!monthlyData[monthKey]) {
          monthlyData[monthKey] = { month: monthLabel, revenue: 0, payments: 0 }
        }
        monthlyData[monthKey].payments += parseFloat(p.amount || "0")
      })
    
    // Convert to array and sort by date
    return Object.values(monthlyData)
      .sort((a, b) => {
        const dateA = new Date(a.month)
        const dateB = new Date(b.month)
        return dateA.getTime() - dateB.getTime()
      })
      .slice(-12) // Last 12 months
  }, [invoices, payments])

  const chartConfig = {
    revenue: {
      label: "Revenue",
      color: "hsl(var(--chart-1))",
    },
    payments: {
      label: "Payments",
      color: "hsl(var(--chart-2))",
    },
  } satisfies ChartConfig

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-slate-500">
        No data available
      </div>
    )
  }

  return (
    <ChartContainer config={chartConfig} className="h-[300px]">
      <LineChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="month" />
        <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}K`} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Line
          type="monotone"
          dataKey="revenue"
          stroke="var(--color-revenue)"
          strokeWidth={2}
          dot={{ r: 4 }}
        />
        <Line
          type="monotone"
          dataKey="payments"
          stroke="var(--color-payments)"
          strokeWidth={2}
          dot={{ r: 4 }}
        />
      </LineChart>
    </ChartContainer>
  )
}
