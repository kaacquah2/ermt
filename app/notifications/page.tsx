"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { Bell, CheckCircle2, XCircle, AlertCircle, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface Notification {
  id: string
  type: "info" | "success" | "warning" | "error"
  title: string
  message: string
  link?: string
  linkLabel?: string
  isRead: boolean
  createdAt: string
}


export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()
  const router = useRouter()
  const { data: session } = useSession()
  const currentUserId = session?.user?.id

  const fetchNotifications = async () => {
    try {
      setLoading(true)
      setError(null)
      
      if (!currentUserId) {
        setLoading(false)
        return
      }

      const response = await fetch("/api/notifications")
      if (response.ok) {
        const data = await response.json()
        setNotifications(data.map((n: any) => ({
          ...n,
          createdAt: n.createdAt || new Date().toISOString(),
        })))
      } else {
        setError("Failed to load notifications")
      }
    } catch (error) {
      console.error("Error fetching notifications:", error)
      setError("Failed to load notifications")
      toast({
        title: "Error",
        description: "Failed to load notifications",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchNotifications()
  }, [currentUserId])

  // Real-time updates using SSE
  useEffect(() => {
    if (!currentUserId) return

    let pollInterval: ReturnType<typeof setInterval> | null = null
    let startedFallbackPolling = false

    const eventSource = new EventSource("/api/notifications/stream", {
      withCredentials: true,
    })

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === "notifications" && data.data) {
          // Merge new notifications with existing ones
          setNotifications((prev) => {
            const existingIds = new Set(prev.map((n) => n.id))
            const newNotifications = data.data.filter((n: Notification) => !existingIds.has(n.id))
            
            // Show toast for each new notification
            newNotifications.forEach((notification: Notification) => {
              toast({
                title: notification.title,
                description: notification.message,
                variant: notification.type === "error" ? "destructive" : "default",
                action: notification.link ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(notification.link!)}
                  >
                    {notification.linkLabel || "View"}
                  </Button>
                ) : undefined,
              })
            })
            
            return [...newNotifications, ...prev].sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            )
          })
        }
      } catch (error) {
        console.error("Error parsing SSE message:", error)
      }
    }

    eventSource.onerror = (error) => {
      console.error("SSE error:", error)
      // Fallback to polling if SSE fails (avoid leaking multiple intervals)
      if (!startedFallbackPolling) {
        startedFallbackPolling = true
        pollInterval = setInterval(() => {
          fetchNotifications()
        }, 30000)
      }
      try {
        eventSource.close()
      } catch {
        // ignore
      }
    }

    return () => {
      try {
        eventSource.close()
      } catch {
        // ignore
      }
      if (pollInterval) clearInterval(pollInterval)
    }
  }, [currentUserId])

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      const response = await fetch(`/api/notifications/${notificationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRead: true }),
      })
      
      if (response.ok) {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === notificationId ? { ...n, isRead: true } : n
          )
        )
      }
    } catch (error) {
      console.error("Error marking notification as read:", error)
      toast({
        title: "Error",
        description: "Failed to mark notification as read",
        variant: "destructive",
      })
    }
  }

  const handleMarkAllAsRead = async () => {
    try {
      const response = await fetch("/api/notifications/mark-all-read", {
        method: "POST",
      })
      
      if (response.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
        toast({
          title: "Success",
          description: "All notifications marked as read",
        })
      }
    } catch (error) {
      console.error("Error marking all notifications as read:", error)
      toast({
        title: "Error",
        description: "Failed to mark all notifications as read",
        variant: "destructive",
      })
    }
  }

  const getNotificationIcon = (type: Notification["type"]) => {
    switch (type) {
      case "success":
        return <CheckCircle2 className="h-5 w-5 text-green-600" />
      case "error":
        return <XCircle className="h-5 w-5 text-red-600" />
      case "warning":
        return <AlertCircle className="h-5 w-5 text-yellow-600" />
      default:
        return <Info className="h-5 w-5 text-blue-600" />
    }
  }

  const getNotificationBadgeVariant = (type: Notification["type"]) => {
    switch (type) {
      case "success":
        return "default"
      case "error":
        return "destructive"
      case "warning":
        return "default"
      default:
        return "secondary"
    }
  }

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={5} />
  }

  if (error) {
    return <ErrorState title="Failed to load notifications" description={error} onRetry={fetchNotifications} />
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Notifications</h1>
          <p className="text-slate-600 mt-1">
            {unreadCount > 0 && (
              <span className="font-medium text-blue-600">
                {unreadCount} unread notification{unreadCount !== 1 ? "s" : ""}
              </span>
            )}
            {unreadCount === 0 && "All caught up!"}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" onClick={handleMarkAllAsRead}>
            Mark All as Read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="You're all caught up! No new notifications at this time."
        />
      ) : (
        <div className="space-y-4">
          {notifications.map((notification) => (
            <Card
              key={notification.id}
              className={`cursor-pointer transition-colors ${
                !notification.isRead ? "border-blue-500 bg-blue-50/50" : ""
              }`}
              onClick={() => {
                if (!notification.isRead) {
                  handleMarkAsRead(notification.id)
                }
                if (notification.link) {
                  router.push(notification.link)
                }
              }}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div className="mt-1">{getNotificationIcon(notification.type)}</div>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-slate-900">
                            {notification.title}
                          </h3>
                          {!notification.isRead && (
                            <span className="w-2 h-2 bg-blue-600 rounded-full" />
                          )}
                        </div>
                        <p className="text-slate-600 mt-1">{notification.message}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={getNotificationBadgeVariant(notification.type)}>
                          {notification.type}
                        </Badge>
                        <span className="text-xs text-slate-500">
                          {new Date(notification.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    {notification.link && (
                      <Button
                        variant="link"
                        className="p-0 h-auto text-blue-600"
                        onClick={(e) => {
                          e.stopPropagation()
                          router.push(notification.link!)
                        }}
                      >
                        {notification.linkLabel || "View Details"} →
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
