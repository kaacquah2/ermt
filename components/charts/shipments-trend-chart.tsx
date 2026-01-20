"use client"

import { useMemo } from "react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

interface ShipmentsTrendChartProps {
  shipments?: Array<{
    createdAt?: string | null
    departureDate?: string | null
    status: string
  }>
}

export function ShipmentsTrendChart({ shipments = [] }: ShipmentsTrendChartProps) {
  const chartData = useMemo(() => {
    // Group by month
    const monthlyData: Record<string, { month: string; count: number }> = {}
    
    shipments.forEach((shipment) => {
      const date = shipment.departureDate 
        ? new Date(shipment.departureDate)
        : shipment.createdAt 
        ? new Date(shipment.createdAt)
        : null
      
      if (!date) return
      
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
      const monthLabel = date.toLocaleDateString("en-US", { month: "short", year: "numeric" })
      
      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = { month: monthLabel, count: 0 }
      }
      monthlyData[monthKey].count += 1
    })
    
    // Convert to array and sort by date
    return Object.values(monthlyData)
      .sort((a, b) => {
        const dateA = new Date(a.month)
        const dateB = new Date(b.month)
        return dateA.getTime() - dateB.getTime()
      })
      .slice(-12) // Last 12 months
  }, [shipments])

  const chartConfig = {
    count: {
      label: "Shipments",
      color: "hsl(var(--chart-1))",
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
        <YAxis />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Line
          type="monotone"
          dataKey="count"
          stroke="var(--color-count)"
          strokeWidth={2}
          dot={{ r: 4 }}
        />
      </LineChart>
    </ChartContainer>
  )
}
