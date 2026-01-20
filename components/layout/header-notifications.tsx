"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import Link from "next/link"
import { Bell } from "lucide-react"
import { Badge } from "@/components/ui/badge"

export function HeaderNotifications() {
  const [unreadCount, setUnreadCount] = useState(0)
  const { data: session } = useSession()
  const currentUserId = session?.user?.id

  useEffect(() => {
    if (!currentUserId) return

    let pollInterval: ReturnType<typeof setInterval> | null = null
    let eventSource: EventSource | null = null
    let startedFallbackPolling = false

    const fetchUnreadCount = async () => {
      try {
        const response = await fetch("/api/notifications/unread-count", { cache: "no-store" })
        if (response.ok) {
          const data = await response.json()
          setUnreadCount(Number(data?.count || 0))
        }
      } catch (error) {
        console.error("Error fetching notification count:", error)
      }
    }

    fetchUnreadCount()

    // Set up SSE to update count in real-time
    eventSource = new EventSource("/api/notifications/stream", {
      withCredentials: true,
    })

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === "unread_count") {
          setUnreadCount(data.count || 0)
        }
      } catch (error) {
        console.error("Error parsing SSE message:", error)
      }
    }

    const startFallbackPolling = () => {
      if (startedFallbackPolling) return
      startedFallbackPolling = true
      pollInterval = setInterval(fetchUnreadCount, 30000)
    }

    eventSource.onerror = () => {
      try {
        eventSource?.close()
      } catch {
        // ignore
      }
      startFallbackPolling()
    }

    return () => {
      try {
        eventSource?.close()
      } catch {
        // ignore
      }
      if (pollInterval) clearInterval(pollInterval)
    }
  }, [currentUserId])

  return (
    <Link
      href="/notifications"
      aria-label="Notifications"
      className="relative inline-flex p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
    >
      <Bell className="h-5 w-5" />
      {unreadCount > 0 && (
        <Badge
          variant="destructive"
          className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
        >
          {unreadCount > 9 ? "9+" : unreadCount}
        </Badge>
      )}
    </Link>
  )
}
