"use client"

import { useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Bell } from "lucide-react"

interface PendingApprovalsBadgeProps {
  className?: string
  showCount?: boolean
}

export function PendingApprovalsBadge({
  className = "",
  showCount = true,
}: PendingApprovalsBadgeProps) {
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchPendingApprovals = async () => {
      try {
        setLoading(true)
        const response = await fetch("/api/contracts/pending-approvals")
        if (response.ok) {
          const data = await response.json()
          setPendingCount(data.count || 0)
        }
      } catch (error) {
        console.error("Error fetching pending approvals:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchPendingApprovals()
    // Refresh every 30 seconds
    const interval = setInterval(fetchPendingApprovals, 30000)
    return () => clearInterval(interval)
  }, [])

  if (loading || pendingCount === 0) {
    return null
  }

  return (
    <Badge
      variant="destructive"
      className={`flex items-center gap-1 ${className}`}
    >
      <Bell className="h-3 w-3" />
      {showCount && (
        <span className="font-semibold">{pendingCount}</span>
      )}
      <span className="hidden sm:inline">
        {pendingCount === 1 ? "Pending Approval" : "Pending Approvals"}
      </span>
    </Badge>
  )
}
