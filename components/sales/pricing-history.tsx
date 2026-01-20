"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts"
import { TrendingUp, TrendingDown, Minus, DollarSign } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

interface PricingData {
  date: string
  price: number
  quantity: number
  destination: string
  contractNumber: string
}

interface CommodityPricing {
  commodity: string
  unit: string
  prices: PricingData[]
  averagePrice: number
  minPrice: number
  maxPrice: number
  priceTrend: 'up' | 'down' | 'stable'
  recentPrice: number
  oldPrice: number
  priceChange: number
}

interface PricingHistoryProps {
  commodities: CommodityPricing[]
  summary: {
    totalCommodities: number
    totalContracts: number
    periodMonths: number
  }
  onCommodityChange?: (commodity: string) => void
  onPeriodChange?: (months: number) => void
}

export function PricingHistory({ 
  commodities, 
  summary,
  onCommodityChange,
  onPeriodChange 
}: PricingHistoryProps) {
  const router = useRouter()
  const [selectedCommodity, setSelectedCommodity] = useState<string>("all")
  const [selectedPeriod, setSelectedPeriod] = useState<number>(12)

  const handleCommodityChange = (value: string) => {
    setSelectedCommodity(value)
    if (onCommodityChange) {
      onCommodityChange(value === "all" ? "" : value)
    }
  }

  const handlePeriodChange = (value: string) => {
    const months = parseInt(value)
    setSelectedPeriod(months)
    if (onPeriodChange) {
      onPeriodChange(months)
    }
  }

  const selectedCommodityData = selectedCommodity === "all"
    ? commodities[0] // Show first commodity by default
    : commodities.find(c => c.commodity === selectedCommodity)

  // Prepare chart data
  const chartData = selectedCommodityData?.prices
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map(p => ({
      date: new Date(p.date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      price: p.price,
      quantity: p.quantity,
    })) || []

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="h-4 w-4 text-green-600" />
      case 'down':
        return <TrendingDown className="h-4 w-4 text-red-600" />
      default:
        return <Minus className="h-4 w-4 text-slate-400" />
    }
  }

  if (commodities.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Pricing History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-slate-500">
            <p>No pricing history available</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DollarSign className="h-5 w-5" />
          Pricing History
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <Label htmlFor="commodity">Commodity</Label>
            <Select value={selectedCommodity} onValueChange={handleCommodityChange}>
              <SelectTrigger id="commodity">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Commodities</SelectItem>
                {commodities.map(c => (
                  <SelectItem key={c.commodity} value={c.commodity}>
                    {c.commodity} ({c.unit})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="period">Time Period</Label>
            <Select value={selectedPeriod.toString()} onValueChange={handlePeriodChange}>
              <SelectTrigger id="period">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3">Last 3 months</SelectItem>
                <SelectItem value="6">Last 6 months</SelectItem>
                <SelectItem value="12">Last 12 months</SelectItem>
                <SelectItem value="24">Last 24 months</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Summary Stats */}
        {selectedCommodityData && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Average Price</p>
              <p className="text-2xl font-bold">${selectedCommodityData.averagePrice.toFixed(2)}</p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Price Range</p>
              <p className="text-2xl font-bold">
                ${selectedCommodityData.minPrice.toFixed(2)} - ${selectedCommodityData.maxPrice.toFixed(2)}
              </p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Price Trend</p>
              <div className="flex items-center gap-2">
                {getTrendIcon(selectedCommodityData.priceTrend)}
                <span className="text-2xl font-bold capitalize">{selectedCommodityData.priceTrend}</span>
              </div>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Price Change</p>
              <p className={`text-2xl font-bold ${selectedCommodityData.priceChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {selectedCommodityData.priceChange >= 0 ? '+' : ''}{selectedCommodityData.priceChange.toFixed(1)}%
              </p>
            </div>
          </div>
        )}

        {/* Chart */}
        {selectedCommodityData && chartData.length > 0 && (
          <div className="h-80 mb-6">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis tickFormatter={(value) => `$${value}`} />
                <Tooltip
                  formatter={(value: number) => [`$${value.toFixed(2)}`, 'Price']}
                  contentStyle={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="price" 
                  stroke="#3b82f6" 
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  name="Unit Price"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* All Commodities Table */}
        <div className="mt-6">
          <h3 className="text-lg font-semibold mb-4">All Commodities Pricing Summary</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Commodity</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead className="text-right">Avg Price</TableHead>
                <TableHead className="text-right">Min Price</TableHead>
                <TableHead className="text-right">Max Price</TableHead>
                <TableHead>Trend</TableHead>
                <TableHead className="text-right">Price Change</TableHead>
                <TableHead className="text-right">Contracts</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {commodities.map((item) => (
                <TableRow 
                  key={`${item.commodity}_${item.unit}`}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  onClick={() => setSelectedCommodity(item.commodity)}
                >
                  <TableCell className="font-medium">{item.commodity}</TableCell>
                  <TableCell>{item.unit}</TableCell>
                  <TableCell className="text-right">${item.averagePrice.toFixed(2)}</TableCell>
                  <TableCell className="text-right">${item.minPrice.toFixed(2)}</TableCell>
                  <TableCell className="text-right">${item.maxPrice.toFixed(2)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {getTrendIcon(item.priceTrend)}
                      <span className="capitalize">{item.priceTrend}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className={item.priceChange >= 0 ? 'text-green-600' : 'text-red-600'}>
                      {item.priceChange >= 0 ? '+' : ''}{item.priceChange.toFixed(1)}%
                    </span>
                  </TableCell>
                  <TableCell className="text-right">{item.prices.length}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
