"use client"

import { useMemo } from "react"
import { PieChart, Pie, Cell, ResponsiveContainer, Legend } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart"

interface CommodityPieChartProps {
  contracts?: Array<{
    commodity: string
    totalValue: string
  }>
  shipments?: Array<{
    commodity: string
    quantity: string
  }>
  type?: "value" | "quantity"
}

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
]

export function CommodityPieChart({
  contracts = [],
  shipments = [],
  type = "value",
}: CommodityPieChartProps) {
  const chartData = useMemo(() => {
    const commodityMap: Record<string, number> = {}
    
    if (type === "value" && contracts.length > 0) {
      contracts.forEach((contract) => {
        const commodity = contract.commodity || "Unknown"
        commodityMap[commodity] = (commodityMap[commodity] || 0) + parseFloat(contract.totalValue || "0")
      })
    } else if (type === "quantity" && shipments.length > 0) {
      shipments.forEach((shipment) => {
        const commodity = shipment.commodity || "Unknown"
        commodityMap[commodity] = (commodityMap[commodity] || 0) + parseFloat(shipment.quantity || "0")
      })
    }
    
    return Object.entries(commodityMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5) // Top 5
  }, [contracts, shipments, type])

  const chartConfig = chartData.reduce((acc, item, index) => {
    acc[item.name] = {
      label: item.name,
      color: COLORS[index % COLORS.length],
    }
    return acc
  }, {} as ChartConfig)

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-slate-500">
        No data available
      </div>
    )
  }

  return (
    <ChartContainer config={chartConfig} className="h-[300px]">
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          labelLine={false}
          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
          outerRadius={80}
          fill="#8884d8"
          dataKey="value"
        >
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <ChartTooltip
          content={<ChartTooltipContent hideLabel />}
          formatter={(value: number) => {
            if (type === "value") {
              return `$${value.toLocaleString()}`
            }
            return value.toLocaleString()
          }}
        />
        <ChartLegend content={<ChartLegendContent />} />
      </PieChart>
    </ChartContainer>
  )
}
