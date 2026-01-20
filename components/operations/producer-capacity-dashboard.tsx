"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Factory, TrendingUp, AlertTriangle, CheckCircle } from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

interface ProducerCapacity {
  producerId: string
  producerName: string
  commodity: string
  location: string | null
  city: string | null
  country: string | null
  status: string
  rating: number
  totalCapacity: number
  reservedQuantity: number
  availableQuantity: number
  activeContractsQuantity: number
  activeContractsCount: number
  utilization: number
  availableCapacity: number
  capacityStatus: 'critical' | 'warning' | 'good'
}

interface ProducerCapacityDashboardProps {
  producers: ProducerCapacity[]
  summary: {
    totalProducers: number
    totalCapacity: number
    totalUtilized: number
    averageUtilization: number
    criticalProducers: number
    warningProducers: number
  }
}

export function ProducerCapacityDashboard({ producers, summary }: ProducerCapacityDashboardProps) {
  const router = useRouter()

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'critical':
        return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/20 dark:text-red-400'
      case 'warning':
        return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400'
      default:
        return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/20 dark:text-green-400'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'critical':
        return <AlertTriangle className="h-4 w-4" />
      case 'warning':
        return <TrendingUp className="h-4 w-4" />
      default:
        return <CheckCircle className="h-4 w-4" />
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Factory className="h-5 w-5" />
          Producer Capacity Dashboard
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total Producers</p>
            <p className="text-2xl font-bold">{summary.totalProducers}</p>
          </div>
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total Capacity</p>
            <p className="text-2xl font-bold">{summary.totalCapacity.toLocaleString()}</p>
          </div>
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Avg Utilization</p>
            <p className="text-2xl font-bold">{summary.averageUtilization.toFixed(1)}%</p>
          </div>
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Capacity Alerts</p>
            <p className="text-2xl font-bold text-red-600">
              {summary.criticalProducers + summary.warningProducers}
            </p>
          </div>
        </div>

        {/* Producers Table */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producer</TableHead>
              <TableHead>Commodity</TableHead>
              <TableHead>Location</TableHead>
              <TableHead className="text-right">Capacity</TableHead>
              <TableHead className="text-right">Utilized</TableHead>
              <TableHead className="text-right">Available</TableHead>
              <TableHead>Utilization</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {producers.map((producer) => (
              <TableRow 
                key={producer.producerId}
                className="hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <TableCell className="font-medium">{producer.producerName}</TableCell>
                <TableCell>{producer.commodity}</TableCell>
                <TableCell>
                  {[producer.city, producer.country].filter(Boolean).join(', ') || producer.location || '-'}
                </TableCell>
                <TableCell className="text-right">{producer.totalCapacity.toLocaleString()}</TableCell>
                <TableCell className="text-right">
                  {(producer.reservedQuantity + producer.activeContractsQuantity).toLocaleString()}
                </TableCell>
                <TableCell className="text-right">
                  <span className={producer.availableCapacity < producer.totalCapacity * 0.1 ? 'text-red-600 font-semibold' : ''}>
                    {producer.availableCapacity.toLocaleString()}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Progress value={producer.utilization} className="flex-1" />
                    <span className="text-sm w-12 text-right">{producer.utilization.toFixed(0)}%</span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className={getStatusColor(producer.capacityStatus)}>
                    <span className="flex items-center gap-1">
                      {getStatusIcon(producer.capacityStatus)}
                      {producer.capacityStatus}
                    </span>
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/producers/${producer.producerId}`)}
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
          onClick={() => router.push('/producers')}
        >
          View All Producers
        </Button>
      </CardContent>
    </Card>
  )
}
