"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertTriangle, DollarSign, Clock, TrendingDown } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"

interface RiskAlert {
  type: string
  severity: 'high' | 'medium' | 'low'
  message: string
  count: number
  value?: number
}

interface RiskAlertsProps {
  alerts: RiskAlert[]
}

export function RiskAlerts({ alerts }: RiskAlertsProps) {
  const router = useRouter()

  if (alerts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-green-600" />
            Risk Alerts
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-slate-500">
            <AlertTriangle className="h-12 w-12 mx-auto mb-2 text-green-600" />
            <p>No risk alerts at this time</p>
            <p className="text-sm mt-1">All systems operating normally</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800'
      case 'medium':
        return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800'
      case 'low':
        return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getIcon = (type: string) => {
    if (type.includes('payment') || type.includes('outstanding')) {
      return <DollarSign className="h-5 w-5" />
    }
    if (type.includes('shipment')) {
      return <Clock className="h-5 w-5" />
    }
    if (type.includes('value') || type.includes('contract')) {
      return <TrendingDown className="h-5 w-5" />
    }
    return <AlertTriangle className="h-5 w-5" />
  }

  const handleAlertClick = (alert: RiskAlert) => {
    if (alert.type === 'high-value-pending') {
      router.push('/contracts?status=pending&minValue=1000000')
    } else if (alert.type === 'overdue-payments') {
      router.push('/finance/invoices?status=overdue')
    } else if (alert.type === 'delayed-shipments') {
      router.push('/shipments?status=delayed')
    } else if (alert.type === 'high-outstanding') {
      router.push('/buyers?outstanding=true')
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-red-600" />
          Risk Alerts
          <Badge variant="destructive" className="ml-2">
            {alerts.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {alerts.map((alert, index) => (
            <div
              key={index}
              className={`p-4 rounded-lg border-2 cursor-pointer hover:shadow-md transition-shadow ${getSeverityColor(alert.severity)}`}
              onClick={() => handleAlertClick(alert)}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  <div className="mt-0.5">
                    {getIcon(alert.type)}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{alert.message}</p>
                    {alert.value && (
                      <p className="text-sm mt-1 opacity-90">
                        Total value: ${alert.value.toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
                <Badge 
                  variant={alert.severity === 'high' ? 'destructive' : alert.severity === 'medium' ? 'default' : 'secondary'}
                  className="ml-2"
                >
                  {alert.severity.toUpperCase()}
                </Badge>
              </div>
            </div>
          ))}
        </div>
        <Button 
          variant="outline" 
          className="w-full mt-4"
          onClick={() => router.push('/reports')}
        >
          View Full Report
        </Button>
      </CardContent>
    </Card>
  )
}
