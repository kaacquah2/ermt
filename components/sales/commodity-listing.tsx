"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Package, TrendingUp, TrendingDown, Minus } from "lucide-react"
import { useRouter } from "next/navigation"

interface Commodity {
  commodity: string
  unit: string
  totalAvailable: number
  averagePrice: number
  minPrice: number
  maxPrice: number
  activeContracts: number
  producerCount: number
  qualityGrades: string[]
  priceRange: string
}

interface CommodityListingProps {
  commodities: Commodity[]
  summary: {
    totalCommodities: number
    totalAvailable: number
    commoditiesWithPricing: number
  }
}

export function CommodityListing({ commodities, summary }: CommodityListingProps) {
  const router = useRouter()

  if (commodities.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Commodity Listing
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-slate-500">
            <p>No commodities available</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          Available Commodities
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Summary */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total Commodities</p>
            <p className="text-2xl font-bold">{summary.totalCommodities}</p>
          </div>
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total Available</p>
            <p className="text-2xl font-bold">{summary.totalAvailable.toLocaleString()}</p>
          </div>
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">With Pricing</p>
            <p className="text-2xl font-bold">{summary.commoditiesWithPricing}</p>
          </div>
        </div>

        {/* Commodities Table */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Commodity</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead className="text-right">Available</TableHead>
              <TableHead className="text-right">Avg Price</TableHead>
              <TableHead className="text-right">Price Range</TableHead>
              <TableHead className="text-right">Producers</TableHead>
              <TableHead className="text-right">Active Contracts</TableHead>
              <TableHead>Quality Grades</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {commodities.map((item) => (
              <TableRow 
                key={`${item.commodity}_${item.unit}`}
                className="hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <TableCell className="font-medium">{item.commodity}</TableCell>
                <TableCell>{item.unit}</TableCell>
                <TableCell className="text-right">
                  <span className={item.totalAvailable > 0 ? 'text-green-600 font-semibold' : 'text-red-600'}>
                    {item.totalAvailable.toLocaleString()}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  {item.averagePrice > 0 ? (
                    <span className="font-semibold">${item.averagePrice.toFixed(2)}</span>
                  ) : (
                    <span className="text-slate-400">N/A</span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {item.priceRange !== 'No recent pricing' ? (
                    <span className="text-sm">${item.priceRange}</span>
                  ) : (
                    <span className="text-slate-400 text-sm">N/A</span>
                  )}
                </TableCell>
                <TableCell className="text-right">{item.producerCount}</TableCell>
                <TableCell className="text-right">{item.activeContracts}</TableCell>
                <TableCell>
                  {item.qualityGrades.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {item.qualityGrades.slice(0, 2).map((grade, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {grade}
                        </Badge>
                      ))}
                      {item.qualityGrades.length > 2 && (
                        <Badge variant="outline" className="text-xs">
                          +{item.qualityGrades.length - 2}
                        </Badge>
                      )}
                    </div>
                  ) : (
                    <span className="text-slate-400 text-sm">N/A</span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/contracts/new?commodity=${encodeURIComponent(item.commodity)}&unit=${encodeURIComponent(item.unit)}`)}
                  >
                    Create Contract
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
