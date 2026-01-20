"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { Activity } from "lucide-react"

interface ActivityLog {
  id: string
  action: string
  entityType: string
  entityId: string
  ipAddress: string | null
  createdAt: string
}

export default function ActivityLogPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchLogs()
  }, [])

  const fetchLogs = async () => {
    try {
      const response = await fetch("/api/audit-logs/user")
      if (response.ok) {
        const data = await response.json()
        setLogs(data)
      }
    } catch (error) {
      console.error("Error fetching activity logs:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={5} />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Activity Log</h1>
        <p className="text-slate-600 mt-1">View your account activity and security events</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            <CardTitle>Your Activity</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <EnhancedTable
            columns={[
              {
                header: "Action",
                accessor: "action",
                render: (v) => <span className="capitalize font-medium">{v}</span>,
                sortable: true,
                filterable: true,
              },
              {
                header: "Entity Type",
                accessor: "entityType",
                render: (v) => <span className="capitalize">{v}</span>,
                sortable: true,
                filterable: true,
              },
              {
                header: "Entity ID",
                accessor: "entityId",
                sortable: true,
              },
              {
                header: "IP Address",
                accessor: "ipAddress",
                render: (v) => v || "—",
              },
              {
                header: "Timestamp",
                accessor: "createdAt",
                render: (v) => new Date(v).toLocaleString(),
                sortable: true,
              },
            ]}
            data={logs}
            searchable={true}
            searchPlaceholder="Search activity logs..."
            pagination={true}
            pageSize={20}
            exportFilename="activity-logs"
          />
        </CardContent>
      </Card>
    </div>
  )
}
