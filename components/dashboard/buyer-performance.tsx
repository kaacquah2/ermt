"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Users, TrendingUp, TrendingDown } from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

interface BuyerPerformance {
  buyerId: string
  buyerName: string
  buyerCountry: string
  contractCount: number
  totalValue: number
  avgValue: number
  completedCount: number
  completionRate: number
  pendingPayments: number
}

interface BuyerPerformanceProps {
  data: BuyerPerformance[]
}

export function BuyerPerformance({ data }: BuyerPerformanceProps) {
  const router = useRouter()

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Buyer Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-slate-500">
            <p>No buyer performance data available</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Top Buyers Performance
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Buyer</TableHead>
              <TableHead>Country</TableHead>
              <TableHead className="text-right">Contracts</TableHead>
              <TableHead className="text-right">Total Value</TableHead>
              <TableHead className="text-right">Completion</TableHead>
              <TableHead className="text-right">Outstanding</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((buyer) => (
              <TableRow 
                key={buyer.buyerId}
                className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                onClick={() => router.push(`/buyers/${buyer.buyerId}`)}
              >
                <TableCell className="font-medium">{buyer.buyerName}</TableCell>
                <TableCell>{buyer.buyerCountry}</TableCell>
                <TableCell className="text-right">{buyer.contractCount}</TableCell>
                <TableCell className="text-right">
                  ${(buyer.totalValue / 1000000).toFixed(2)}M
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    {buyer.completionRate >= 80 ? (
                      <TrendingUp className="h-4 w-4 text-green-600" />
                    ) : buyer.completionRate < 50 ? (
                      <TrendingDown className="h-4 w-4 text-red-600" />
                    ) : null}
                    <span>{buyer.completionRate.toFixed(1)}%</span>
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  {buyer.pendingPayments > 0 ? (
                    <Badge variant={buyer.pendingPayments > 100000 ? "destructive" : "default"}>
                      ${(buyer.pendingPayments / 1000).toFixed(0)}K
                    </Badge>
                  ) : (
                    <span className="text-green-600">Paid</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Button 
          variant="outline" 
          className="w-full mt-4"
          onClick={() => router.push('/buyers')}
        >
          View All Buyers
        </Button>
      </CardContent>
    </Card>
  )
}
