"use client"

import { useState, useEffect, useRef } from "react"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Send, X, Minimize2, Maximize2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

interface ChatMessage {
  id: string
  senderId: string
  senderName: string
  body: string
  createdAt: string
}

interface LiveChatProps {
  conversationId?: string
  recipientId?: string
  recipientName?: string
  className?: string
}

export function LiveChat({ conversationId, recipientId, recipientName, className }: LiveChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [newMessage, setNewMessage] = useState("")
  const [isMinimized, setIsMinimized] = useState(false)
  const [isConnected, setIsConnected] = useState(false)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const { data: session } = useSession()
  const { toast } = useToast()
  const currentUserId = session?.user?.id

  // Fetch initial messages
  useEffect(() => {
    if (!conversationId && !recipientId) return

    const fetchMessages = async () => {
      try {
        const url = conversationId
          ? `/api/messages?conversationId=${conversationId}`
          : `/api/messages?recipientId=${recipientId}`
        const response = await fetch(url)
        if (response.ok) {
          const data = await response.json()
          setMessages(data)
        }
      } catch (error) {
        console.error("Error fetching messages:", error)
      }
    }

    fetchMessages()
  }, [conversationId, recipientId])

  // Real-time message stream
  useEffect(() => {
    if (!currentUserId || (!conversationId && !recipientId)) return

    const streamUrl = conversationId
      ? `/api/messages/stream?conversationId=${conversationId}`
      : `/api/messages/stream?recipientId=${recipientId}`

    const eventSource = new EventSource(streamUrl, {
      withCredentials: true,
    })

    eventSource.onopen = () => {
      setIsConnected(true)
    }

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === "messages" && data.data) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id))
            const newMessages = data.data.filter((m: ChatMessage) => !existingIds.has(m.id))
            return [...prev, ...newMessages].sort(
              (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
            )
          })
          // Scroll to bottom
          setTimeout(() => {
            scrollAreaRef.current?.scrollTo({
              top: scrollAreaRef.current.scrollHeight,
              behavior: "smooth",
            })
          }, 100)
        }
      } catch (error) {
        console.error("Error parsing SSE message:", error)
      }
    }

    eventSource.onerror = () => {
      setIsConnected(false)
    }

    return () => {
      eventSource.close()
    }
  }, [currentUserId, conversationId, recipientId])

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !recipientId) return

    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipientId,
          body: newMessage,
        }),
      })

      if (response.ok) {
        setNewMessage("")
        // Message will appear via SSE
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to send message",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error sending message:", error)
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      })
    }
  }

  if (isMinimized) {
    return (
      <div className={cn("fixed bottom-4 right-4 z-50", className)}>
        <Button
          onClick={() => setIsMinimized(false)}
          className="rounded-full shadow-lg"
          size="lg"
        >
          <Maximize2 className="h-4 w-4 mr-2" />
          Open Chat
        </Button>
      </div>
    )
  }

  return (
    <Card className={cn("fixed bottom-4 right-4 w-96 h-[500px] z-50 shadow-xl", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">
            {recipientName || "Chat"}
            {isConnected && (
              <span className="ml-2 w-2 h-2 bg-green-500 rounded-full inline-block" />
            )}
          </CardTitle>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMinimized(true)}
              className="h-6 w-6"
            >
              <Minimize2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMinimized(true)}
              className="h-6 w-6"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0 flex flex-col h-[calc(500px-73px)]">
        <ScrollArea className="flex-1 px-4" ref={scrollAreaRef}>
          <div className="space-y-4 py-4">
            {messages.length === 0 ? (
              <div className="text-center text-slate-500 py-8">
                <p>No messages yet. Start the conversation!</p>
              </div>
            ) : (
              messages.map((message) => {
                const isOwn = message.senderId === currentUserId
                return (
                  <div
                    key={message.id}
                    className={cn("flex", isOwn ? "justify-end" : "justify-start")}
                  >
                    <div
                      className={cn(
                        "max-w-[80%] rounded-lg px-3 py-2",
                        isOwn
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-900"
                      )}
                    >
                      {!isOwn && (
                        <p className="text-xs font-semibold mb-1 opacity-80">
                          {message.senderName}
                        </p>
                      )}
                      <p className="text-sm">{message.body}</p>
                      <p className={cn("text-xs mt-1", isOwn ? "text-blue-100" : "text-slate-500")}>
                        {new Date(message.createdAt).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </ScrollArea>
        <div className="border-t p-4">
          <div className="flex gap-2">
            <Input
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  handleSendMessage()
                }
              }}
              placeholder="Type a message..."
              disabled={!recipientId}
            />
            <Button onClick={handleSendMessage} disabled={!newMessage.trim() || !recipientId}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
