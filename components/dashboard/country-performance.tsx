"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts"
import { Globe } from "lucide-react"

interface CountryPerformance {
  destination: string
  contractCount: number
  totalValue: number
  avgValue: number
  completedCount: number
  completionRate: number
}

interface CountryPerformanceProps {
  data: CountryPerformance[]
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16']

export function CountryPerformance({ data }: CountryPerformanceProps) {
  if (data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Country Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-slate-500">
            <p>No country performance data available</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const chartData = data.map(item => ({
    country: item.destination,
    value: item.totalValue / 1000000, // Convert to millions
    contracts: item.contractCount,
    completionRate: item.completionRate,
  }))

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5" />
          Country Performance
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={(value) => `$${value}M`} />
              <YAxis dataKey="country" type="category" width={100} />
              <Tooltip
                formatter={(value: number, name: string) => {
                  if (name === 'value') return [`$${value.toFixed(2)}M`, 'Total Value']
                  if (name === 'contracts') return [value, 'Contracts']
                  if (name === 'completionRate') return [`${value.toFixed(1)}%`, 'Completion Rate']
                  return [value, name]
                }}
                contentStyle={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '8px' }}
              />
              <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 space-y-2">
          {data.slice(0, 5).map((item, index) => (
            <div key={item.destination} className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-800 rounded">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                <span className="font-medium">{item.destination}</span>
              </div>
              <div className="text-right">
                <div className="font-semibold">${(item.totalValue / 1000000).toFixed(2)}M</div>
                <div className="text-xs text-slate-500">{item.contractCount} contracts • {item.completionRate.toFixed(1)}% completion</div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
