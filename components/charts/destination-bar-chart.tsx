"use client"

import { useMemo } from "react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

interface DestinationBarChartProps {
  contracts?: Array<{
    destination: string
    totalValue: string
  }>
  shipments?: Array<{
    destination: string
    quantity: string
  }>
  type?: "value" | "quantity"
}

export function DestinationBarChart({
  contracts = [],
  shipments = [],
  type = "value",
}: DestinationBarChartProps) {
  const chartData = useMemo(() => {
    const destinationMap: Record<string, number> = {}
    
    if (type === "value" && contracts.length > 0) {
      contracts.forEach((contract) => {
        const destination = contract.destination || "Unknown"
        destinationMap[destination] = (destinationMap[destination] || 0) + parseFloat(contract.totalValue || "0")
      })
    } else if (type === "quantity" && shipments.length > 0) {
      shipments.forEach((shipment) => {
        const destination = shipment.destination || "Unknown"
        destinationMap[destination] = (destinationMap[destination] || 0) + parseFloat(shipment.quantity || "0")
      })
    }
    
    return Object.entries(destinationMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10) // Top 10 destinations
  }, [contracts, shipments, type])

  const chartConfig = {
    value: {
      label: type === "value" ? "Total Value" : "Quantity",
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
      <BarChart data={chartData} layout="vertical">
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis type="number" tickFormatter={(value) => {
          if (type === "value") {
            return `$${(value / 1000).toFixed(0)}K`
          }
          return value.toLocaleString()
        }} />
        <YAxis dataKey="name" type="category" width={100} />
        <ChartTooltip
          content={<ChartTooltipContent />}
          formatter={(value: number) => {
            if (type === "value") {
              return `$${value.toLocaleString()}`
            }
            return value.toLocaleString()
          }}
        />
        <Bar dataKey="value" fill="var(--color-value)" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ChartContainer>
  )
}
