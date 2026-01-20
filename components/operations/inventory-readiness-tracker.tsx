"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Package, AlertCircle, Clock, CheckCircle2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"

interface ContractReadiness {
  contractId: string
  contractNumber: string
  producerId: string
  commodity: string
  requiredQuantity: number
  unit: string
  totalValue: number
  status: string
  shipDate: string | null
  deliveryDate: string | null
  reservedInventory: number
  availableInventory: number
  totalAvailable: number
  shortage: number
  readinessPercent: number
  readinessStatus: 'ready' | 'partial' | 'insufficient' | 'not-started'
  hasShipment: boolean
  shipmentStatus: string | null
  daysUntilShip: number | null
  isDeadlineApproaching: boolean
  isOverdue: boolean
  priority: 'critical' | 'high' | 'medium' | 'low'
}

interface InventoryReadinessTrackerProps {
  contracts: ContractReadiness[]
  summary: {
    total: number
    ready: number
    partial: number
    insufficient: number
    notStarted: number
    deadlineApproaching: number
    overdue: number
  }
}

export function InventoryReadinessTracker({ contracts, summary }: InventoryReadinessTrackerProps) {
  const router = useRouter()

  const getReadinessColor = (status: string) => {
    switch (status) {
      case 'ready':
        return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/20 dark:text-green-400'
      case 'partial':
        return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400'
      case 'insufficient':
        return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/20 dark:text-orange-400'
      default:
        return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/20 dark:text-red-400'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical':
        return 'bg-red-600 text-white'
      case 'high':
        return 'bg-orange-600 text-white'
      case 'medium':
        return 'bg-amber-600 text-white'
      default:
        return 'bg-blue-600 text-white'
    }
  }

  const formatDaysUntilShip = (days: number | null) => {
    if (days === null) return 'Not set'
    if (days < 0) return `${Math.abs(days)} days overdue`
    if (days === 0) return 'Today'
    if (days === 1) return 'Tomorrow'
    return `${days} days`
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          Inventory & Readiness Tracker
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
            <p className="text-sm text-green-600 dark:text-green-400 mb-1">Ready</p>
            <p className="text-2xl font-bold text-green-700 dark:text-green-300">{summary.ready}</p>
          </div>
          <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
            <p className="text-sm text-amber-600 dark:text-amber-400 mb-1">Partial</p>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{summary.partial}</p>
          </div>
          <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
            <p className="text-sm text-orange-600 dark:text-orange-400 mb-1">Insufficient</p>
            <p className="text-2xl font-bold text-orange-700 dark:text-orange-300">{summary.insufficient}</p>
          </div>
          <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
            <p className="text-sm text-red-600 dark:text-red-400 mb-1">Overdue</p>
            <p className="text-2xl font-bold text-red-700 dark:text-red-300">{summary.overdue}</p>
          </div>
        </div>

        {/* Contracts Table */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Contract #</TableHead>
              <TableHead>Commodity</TableHead>
              <TableHead className="text-right">Required</TableHead>
              <TableHead className="text-right">Available</TableHead>
              <TableHead className="text-right">Shortage</TableHead>
              <TableHead>Readiness</TableHead>
              <TableHead>Deadline</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {contracts.map((contract) => (
              <TableRow 
                key={contract.contractId}
                className={`hover:bg-slate-50 dark:hover:bg-slate-800 ${
                  contract.priority === 'critical' ? 'bg-red-50/50 dark:bg-red-900/10' : ''
                }`}
              >
                <TableCell className="font-medium">{contract.contractNumber}</TableCell>
                <TableCell>{contract.commodity}</TableCell>
                <TableCell className="text-right">
                  {contract.requiredQuantity.toLocaleString()} {contract.unit}
                </TableCell>
                <TableCell className="text-right">
                  <span className={contract.totalAvailable < contract.requiredQuantity ? 'text-red-600 font-semibold' : 'text-green-600'}>
                    {contract.totalAvailable.toLocaleString()} {contract.unit}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  {contract.shortage > 0 ? (
                    <span className="text-red-600 font-semibold">
                      -{contract.shortage.toLocaleString()} {contract.unit}
                    </span>
                  ) : (
                    <span className="text-green-600">✓</span>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Progress value={contract.readinessPercent} className="flex-1" />
                    <Badge variant="outline" className={getReadinessColor(contract.readinessStatus)}>
                      {contract.readinessStatus}
                    </Badge>
                  </div>
                </TableCell>
                <TableCell>
                  {contract.shipDate ? (
                    <div className="flex items-center gap-1">
                      {contract.isOverdue && <AlertCircle className="h-4 w-4 text-red-600" />}
                      {contract.isDeadlineApproaching && !contract.isOverdue && <Clock className="h-4 w-4 text-amber-600" />}
                      <span className={contract.isOverdue ? 'text-red-600 font-semibold' : contract.isDeadlineApproaching ? 'text-amber-600' : ''}>
                        {formatDaysUntilShip(contract.daysUntilShip)}
                      </span>
                    </div>
                  ) : (
                    <span className="text-slate-400">Not set</span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge className={getPriorityColor(contract.priority)}>
                    {contract.priority}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/contracts/${contract.contractId}`)}
                  >
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Button 
          variant="outline" 
          className="w-full mt-4"
          onClick={() => router.push('/contracts')}
        >
          View All Contracts
        </Button>
      </CardContent>
    </Card>
  )
}
