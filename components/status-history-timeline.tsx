"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"
import { Clock, User, FileText } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"

interface StatusHistoryEntry {
  id: string
  action: string
  entityType: string
  entityId: string
  changes?: Record<string, { old: any; new: any }>
  metadata?: Record<string, any>
  userId?: string | null
  userName?: string | null
  createdAt: string
}

interface StatusHistoryTimelineProps {
  entityType: "contract" | "shipment" | "invoice"
  entityId: string
}

export function StatusHistoryTimeline({
  entityType,
  entityId,
}: StatusHistoryTimelineProps) {
  const [history, setHistory] = useState<StatusHistoryEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setLoading(true)
        const response = await fetch(
          `/api/audit-logs?entityType=${entityType}&entityId=${entityId}`
        )
        if (response.ok) {
          const data = await response.json()
          // Filter for status-related changes
          const statusHistory = data
            .filter((entry: StatusHistoryEntry) => {
              // Include status changes, approvals, and rejections
              return (
                entry.action === "update" ||
                entry.action === "approve" ||
                entry.action === "reject" ||
                (entry.changes && "status" in entry.changes)
              )
            })
            .map((entry: StatusHistoryEntry) => {
              // Try to get user name from metadata or fetch it
              return {
                ...entry,
                userName: entry.metadata?.userName || "System",
              }
            })
          setHistory(statusHistory)
        }
      } catch (error) {
        console.error("Error fetching status history:", error)
      } finally {
        setLoading(false)
      }
    }

    if (entityId) {
      fetchHistory()
    }
  }, [entityType, entityId])

  const getStatusFromEntry = (entry: StatusHistoryEntry): string | null => {
    if (entry.changes?.status) {
      return entry.changes.status.new
    }
    if (entry.action === "approve") {
      return "approved"
    }
    if (entry.action === "reject") {
      return "rejected"
    }
    if (entry.metadata?.status) {
      return entry.metadata.status
    }
    return null
  }

  const getActionLabel = (entry: StatusHistoryEntry): string => {
    if (entry.action === "approve") {
      return "Approved"
    }
    if (entry.action === "reject") {
      return "Rejected"
    }
    if (entry.changes?.status) {
      return `Status changed from ${entry.changes.status.old} to ${entry.changes.status.new}`
    }
    return entry.action.charAt(0).toUpperCase() + entry.action.slice(1)
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Status History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="h-4 w-4 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (history.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Status History</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">No status history available</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Status History</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-slate-200" />

          <div className="space-y-6">
            {history.map((entry, index) => {
              const status = getStatusFromEntry(entry)
              const isLast = index === history.length - 1

              return (
                <div key={entry.id} className="relative flex gap-4">
                  {/* Timeline dot */}
                  <div className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white border-2 border-slate-300">
                    <Clock className="h-4 w-4 text-slate-600" />
                  </div>

                  {/* Content */}
                  <div className="flex-1 space-y-1 pb-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-slate-900">
                          {getActionLabel(entry)}
                        </p>
                        {entry.metadata?.comments && (
                          <div className="mt-1 flex items-start gap-2">
                            <FileText className="h-3 w-3 text-slate-400 mt-0.5" />
                            <p className="text-xs text-slate-600">
                              {entry.metadata.comments}
                            </p>
                          </div>
                        )}
                        {entry.metadata?.department && (
                          <p className="text-xs text-slate-500 mt-1">
                            Department: {entry.metadata.department}
                          </p>
                        )}
                      </div>
                      {status && (
                        <StatusBadge status={status} />
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-xs text-slate-500">
                      <div className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        <span>{entry.userName || "System"}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <span>
                          {new Date(entry.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
