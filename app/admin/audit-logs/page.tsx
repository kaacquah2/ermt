"use client"

import { EnhancedTable } from "@/components/enhanced-table"
import { useState, useEffect } from "react"

interface AuditLog {
  id: string
  userId: string | null
  action: string
  entityType: string
  entityId: string
  createdAt: string
  ipAddress: string | null
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchLogs()
  }, [])

  const fetchLogs = async () => {
    try {
      const response = await fetch('/api/audit-logs')
      if (response.ok) {
        const data = await response.json()
        setLogs(data)
      }
    } catch (error) {
      console.error('Error fetching audit logs:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <div className="p-6">Loading...</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Audit Logs</h1>
        <p className="text-slate-600 mt-1">System activity and security audit trail</p>
      </div>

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
          { header: "Entity ID", accessor: "entityId", sortable: true },
          { header: "User ID", accessor: "userId", sortable: true },
          { header: "IP Address", accessor: "ipAddress" },
          {
            header: "Timestamp",
            accessor: "createdAt",
            render: (v) => new Date(v).toLocaleString(),
            sortable: true,
          },
        ]}
        data={logs}
        searchable={true}
        searchPlaceholder="Search audit logs..."
        pagination={true}
        pageSize={20}
        exportFilename="audit-logs"
      />
    </div>
  )
}
