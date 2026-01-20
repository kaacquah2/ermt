"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FileText, Eye, AlertCircle } from "lucide-react"
import { useRouter } from "next/navigation"
import { StatusBadge } from "@/components/status-badge"

interface LargeContract {
  id: string
  contractNumber: string
  totalValue: number
  status: string
  commodity: string
  destination: string
  createdAt: string | null
  buyerId: string
}

interface LargeContractsReviewProps {
  contracts: LargeContract[]
}

export function LargeContractsReview({ contracts }: LargeContractsReviewProps) {
  const router = useRouter()

  if (contracts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Large Contracts Review
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-slate-500">
            <AlertCircle className="h-12 w-12 mx-auto mb-2 text-green-600" />
            <p>No large contracts pending review</p>
            <p className="text-sm mt-1">All high-value contracts have been processed</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Large Contracts Pending Review
            <Badge variant="destructive" className="ml-2">
              {contracts.length}
            </Badge>
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-md">
          <p className="text-sm text-amber-800 dark:text-amber-200">
            <strong>Attention:</strong> These contracts exceed $500,000 and require executive review before approval.
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Contract #</TableHead>
              <TableHead>Commodity</TableHead>
              <TableHead>Destination</TableHead>
              <TableHead className="text-right">Value</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {contracts.map((contract) => (
              <TableRow key={contract.id} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                <TableCell className="font-medium">{contract.contractNumber}</TableCell>
                <TableCell>{contract.commodity}</TableCell>
                <TableCell>{contract.destination}</TableCell>
                <TableCell className="text-right font-semibold">
                  ${(contract.totalValue / 1000000).toFixed(2)}M
                </TableCell>
                <TableCell>
                  <StatusBadge status={contract.status} />
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/contracts/${contract.id}`)}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    Review
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Button 
          variant="outline" 
          className="w-full mt-4"
          onClick={() => router.push('/contracts?status=pending&minValue=500000')}
        >
          View All Large Contracts
        </Button>
      </CardContent>
    </Card>
  )
}
