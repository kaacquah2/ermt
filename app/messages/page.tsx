"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { MessageSquare, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { useSession } from "next-auth/react"

interface Message {
  id: string
  contractId?: string | null
  shipmentId?: string | null
  senderId: string
  recipientId: string
  subject?: string | null
  body: string
  isRead: boolean
  readAt?: string | null
  attachments?: Array<{ name: string; url: string }> | null
  createdAt: string
  updatedAt: string
  senderName?: string
  recipientName?: string
}

export default function MessagesPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()
  const router = useRouter()
  const { data: session } = useSession()
  const currentUserId = session?.user?.id

  const fetchMessages = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch("/api/messages")
      if (response.ok) {
        const data = await response.json()
        
        // Fetch user names for senders and recipients
        const usersResponse = await fetch("/api/users")
        let usersMap: Record<string, string> = {}
        if (usersResponse.ok) {
          const users = await usersResponse.json()
          usersMap = users.reduce((acc: Record<string, string>, user: any) => {
            acc[user.id] = user.name || user.email
            return acc
          }, {})
        }
        
        // Enrich messages with user names
        const enrichedMessages = data.map((msg: Message) => ({
          ...msg,
          senderName: usersMap[msg.senderId] || "Unknown",
          recipientName: usersMap[msg.recipientId] || "Unknown",
        }))
        
        setMessages(enrichedMessages)
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || "Failed to load messages")
        toast({
          title: "Error",
          description: errorData.error || "Failed to load messages",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching messages:", error)
      setError("Failed to load messages")
      toast({
        title: "Error",
        description: "Failed to load messages",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMessages()
  }, [])

  // Real-time updates using SSE
  useEffect(() => {
    if (!currentUserId) return

    const eventSource = new EventSource("/api/messages/stream", {
      withCredentials: true,
    })

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === "messages" && data.data) {
          // Update messages with new ones
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id))
            const newMessages = data.data.filter((m: Message) => !existingIds.has(m.id))
            if (newMessages.length > 0) {
              fetchMessages() // Refresh full list
            }
            return prev
          })
        } else if (data.type === "unread_count") {
          // Just refresh to update unread count
          fetchMessages()
        }
      } catch (error) {
        console.error("Error parsing SSE message:", error)
      }
    }

    eventSource.onerror = () => {
      // Fallback to polling if SSE fails
      const interval = setInterval(() => {
        fetchMessages()
      }, 30000)
      return () => {
        clearInterval(interval)
        eventSource.close()
      }
    }

    return () => {
      eventSource.close()
    }
  }, [currentUserId])

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={6} />
  }

  if (error) {
    return <ErrorState title="Failed to load messages" description={error} onRetry={fetchMessages} />
  }

  // Separate messages into inbox (received) and sent
  const inboxMessages = messages.filter((msg) => msg.recipientId === currentUserId)
  const sentMessages = messages.filter((msg) => msg.senderId === currentUserId)
  const unreadCount = inboxMessages.filter((msg) => !msg.isRead).length

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Messages</h1>
          <p className="text-slate-600 mt-1">
            {unreadCount > 0 && (
              <span className="font-medium text-blue-600">
                {unreadCount} unread message{unreadCount !== 1 ? "s" : ""}
              </span>
            )}
            {unreadCount === 0 && "No unread messages"}
          </p>
        </div>
        <Button onClick={() => router.push("/messages/new")}>
          <Mail className="mr-2 h-4 w-4" />
          New Message
        </Button>
      </div>

      {messages.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No messages"
          description="You haven't sent or received any messages yet"
          action={{
            label: "Send Your First Message",
            onClick: () => router.push("/messages/new"),
          }}
        />
      ) : (
        <div className="space-y-6">
          {/* Inbox */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-slate-900">Inbox</h2>
              {unreadCount > 0 && (
                <Badge variant="info">
                  {unreadCount} unread
                </Badge>
              )}
            </div>
            {inboxMessages.length === 0 ? (
              <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
                <p className="text-slate-600">No messages in inbox</p>
              </div>
            ) : (
              <EnhancedTable
                columns={[
                  {
                    header: "From",
                    accessor: "senderName",
                    sortable: true,
                    render: (v) => <span className="font-medium">{v}</span>,
                  },
                  {
                    header: "Subject",
                    accessor: "subject",
                    sortable: true,
                    render: (v, row) => (
                      <div className="flex items-center gap-2">
                        {!row.isRead && (
                          <span className="w-2 h-2 bg-blue-600 rounded-full" />
                        )}
                        <span className={!row.isRead ? "font-semibold" : ""}>
                          {v || "(No subject)"}
                        </span>
                      </div>
                    ),
                  },
                  {
                    header: "Preview",
                    accessor: "body",
                    render: (v) => (
                      <span className="text-slate-600 text-sm truncate max-w-md">
                        {v.length > 100 ? `${v.substring(0, 100)}...` : v}
                      </span>
                    ),
                  },
                  {
                    header: "Date",
                    accessor: "createdAt",
                    sortable: true,
                    render: (v) => new Date(v).toLocaleString(),
                  },
                  {
                    header: "Status",
                    accessor: "isRead",
                    render: (v) => (
                      <Badge variant={v ? "secondary" : "default"} className={v ? "" : "bg-blue-600"}>
                        {v ? "Read" : "Unread"}
                      </Badge>
                    ),
                    sortable: true,
                    filterable: true,
                    filterType: "select",
                    filterOptions: [
                      { label: "Unread", value: "false" },
                      { label: "Read", value: "true" },
                    ],
                  },
                ]}
                data={inboxMessages}
                searchable={true}
                searchPlaceholder="Search messages..."
                pagination={true}
                pageSize={10}
                onRowClick={(row) => router.push(`/messages/${row.id}`)}
                exportFilename="messages-inbox"
              />
            )}
          </div>

          {/* Sent */}
          <div>
            <h2 className="text-xl font-semibold text-slate-900 mb-4">Sent</h2>
            {sentMessages.length === 0 ? (
              <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
                <p className="text-slate-600">No sent messages</p>
              </div>
            ) : (
              <EnhancedTable
                columns={[
                  {
                    header: "To",
                    accessor: "recipientName",
                    sortable: true,
                    render: (v) => <span className="font-medium">{v}</span>,
                  },
                  {
                    header: "Subject",
                    accessor: "subject",
                    sortable: true,
                    render: (v) => <span>{v || "(No subject)"}</span>,
                  },
                  {
                    header: "Preview",
                    accessor: "body",
                    render: (v) => (
                      <span className="text-slate-600 text-sm truncate max-w-md">
                        {v.length > 100 ? `${v.substring(0, 100)}...` : v}
                      </span>
                    ),
                  },
                  {
                    header: "Date",
                    accessor: "createdAt",
                    sortable: true,
                    render: (v) => new Date(v).toLocaleString(),
                  },
                  {
                    header: "Read",
                    accessor: "isRead",
                    render: (v) => (
                      <Badge variant={v ? "default" : "secondary"}>
                        {v ? "Read" : "Unread"}
                      </Badge>
                    ),
                    sortable: true,
                  },
                ]}
                data={sentMessages}
                searchable={true}
                searchPlaceholder="Search sent messages..."
                pagination={true}
                pageSize={10}
                onRowClick={(row) => router.push(`/messages/${row.id}`)}
                exportFilename="messages-sent"
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
