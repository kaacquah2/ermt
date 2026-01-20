"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { EnhancedTable } from "@/components/enhanced-table"
import { useToast } from "@/hooks/use-toast"
import { Monitor, Trash2 } from "lucide-react"
import { LoadingSkeleton } from "@/components/loading-skeleton"

interface Session {
  id: string
  sessionToken: string
  expires: string
  ipAddress: string | null
  userAgent: string | null
  location: string | null
  isCurrent: boolean
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    fetchSessions()
  }, [])

  const fetchSessions = async () => {
    try {
      const response = await fetch("/api/sessions")
      if (response.ok) {
        const data = await response.json()
        setSessions(data)
      }
    } catch (error) {
      console.error("Error fetching sessions:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleRevoke = async (sessionId: string) => {
    if (!confirm("Are you sure you want to revoke this session?")) return

    try {
      const response = await fetch(`/api/sessions?id=${sessionId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Session revoked successfully",
        })
        fetchSessions()
      } else {
        toast({
          title: "Error",
          description: "Failed to revoke session",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error revoking session:", error)
      toast({
        title: "Error",
        description: "Failed to revoke session",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={5} />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Active Sessions</h1>
        <p className="text-slate-600 mt-1">Manage your active sessions across devices</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          <EnhancedTable
            columns={[
              {
                header: "Device",
                accessor: "userAgent",
                render: (v) => (
                  <div className="flex items-center gap-2">
                    <Monitor className="h-4 w-4" />
                    <span className="text-sm">{v || "Unknown device"}</span>
                  </div>
                ),
              },
              {
                header: "Location",
                accessor: "location",
                render: (v) => v || "Unknown",
              },
              {
                header: "IP Address",
                accessor: "ipAddress",
                render: (v) => v || "—",
              },
              {
                header: "Expires",
                accessor: "expires",
                render: (v) => new Date(v).toLocaleString(),
                sortable: true,
              },
              {
                header: "Status",
                accessor: "isCurrent",
                render: (v) => (
                  <Badge variant={v ? "default" : "secondary"}>
                    {v ? "Current" : "Active"}
                  </Badge>
                ),
              },
              {
                header: "Actions",
                accessor: "id",
                render: (id, row) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRevoke(id)}
                    disabled={row.isCurrent}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                ),
              },
            ]}
            data={sessions}
            pagination={true}
            pageSize={10}
          />
        </CardContent>
      </Card>
    </div>
  )
}
