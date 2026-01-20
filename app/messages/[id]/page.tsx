"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Breadcrumb } from "@/components/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { useSession } from "next-auth/react"
import { ArrowLeft, Reply, Mail, Calendar, User, FileText, Link as LinkIcon } from "lucide-react"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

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

export default function MessageDetailPage() {
  const params = useParams()
  const router = useRouter()
  const messageId = params.id as string
  const [message, setMessage] = useState<Message | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [replying, setReplying] = useState(false)
  const [replySubject, setReplySubject] = useState("")
  const [replyBody, setReplyBody] = useState("")
  const [replyRecipientId, setReplyRecipientId] = useState("")
  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string }>>([])
  const { toast } = useToast()
  const { data: session } = useSession()
  const currentUserId = session?.user?.id
  const isComposeMode = messageId === "new"

  const fetchMessage = async () => {
    if (isComposeMode) {
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`/api/messages/${messageId}`)
      if (response.ok) {
        const data = await response.json()
        
        // Fetch user names
        const usersResponse = await fetch("/api/users")
        if (usersResponse.ok) {
          const usersData = await usersResponse.json()
          const usersMap: Record<string, string> = usersData.reduce((acc: Record<string, string>, user: any) => {
            acc[user.id] = user.name || user.email
            return acc
          }, {})
          
          setMessage({
            ...data,
            senderName: usersMap[data.senderId] || "Unknown",
            recipientName: usersMap[data.recipientId] || "Unknown",
          })
        } else {
          setMessage(data)
        }
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || "Failed to load message")
        toast({
          title: "Error",
          description: errorData.error || "Failed to load message",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching message:", error)
      setError("Failed to load message")
      toast({
        title: "Error",
        description: "Failed to load message",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const fetchUsers = async () => {
    try {
      const response = await fetch("/api/users")
      if (response.ok) {
        const data = await response.json()
        setUsers(data)
      }
    } catch (error) {
      console.error("Error fetching users:", error)
    }
  }

  useEffect(() => {
    fetchMessage()
    if (isComposeMode || replying) {
      fetchUsers()
    }
  }, [messageId, replying])

  // Set reply recipient when viewing a message
  useEffect(() => {
    if (message && !isComposeMode) {
      const otherUserId = message.senderId === currentUserId ? message.recipientId : message.senderId
      setReplyRecipientId(otherUserId)
      setReplySubject(message.subject?.startsWith("Re: ") ? message.subject : `Re: ${message.subject || ""}`)
    }
  }, [message, currentUserId, isComposeMode])

  const handleSendReply = async () => {
    if (!replyBody.trim() || !replyRecipientId) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipientId: replyRecipientId,
          subject: replySubject || undefined,
          body: replyBody,
          contractId: message?.contractId || undefined,
          shipmentId: message?.shipmentId || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: isComposeMode ? "Message sent successfully" : "Reply sent successfully",
        })
        if (isComposeMode) {
          router.push("/messages")
        } else {
          setReplying(false)
          setReplyBody("")
          fetchMessage()
        }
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

  if (loading) {
    return <LoadingSkeleton.DetailPageSkeleton />
  }

  if (error && !isComposeMode) {
    return <ErrorState title="Failed to load message" description={error} onRetry={fetchMessage} />
  }

  // Compose new message mode
  if (isComposeMode) {
    return (
      <div className="space-y-6">
        <Breadcrumb
          items={[
            { label: "Messages", href: "/messages" },
            { label: "New Message" },
          ]}
        />
        <div className="flex justify-between items-start">
          <h1 className="text-3xl font-bold text-slate-900">New Message</h1>
          <Button variant="outline" onClick={() => router.push("/messages")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Compose Message</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="recipient">To</Label>
              <Select value={replyRecipientId} onValueChange={setReplyRecipientId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select recipient" />
                </SelectTrigger>
                <SelectContent>
                  {users
                    .filter((u) => u.id !== currentUserId)
                    .map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name || user.email}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                value={replySubject}
                onChange={(e) => setReplySubject(e.target.value)}
                placeholder="Message subject"
              />
            </div>
            <div>
              <Label htmlFor="body">Message</Label>
              <Textarea
                id="body"
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Type your message here..."
                rows={10}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => router.push("/messages")}>
                Cancel
              </Button>
              <Button onClick={handleSendReply}>
                <Mail className="mr-2 h-4 w-4" />
                Send Message
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // View message mode
  if (!message) {
    return <ErrorState title="Message not found" description="The message you're looking for doesn't exist" onRetry={fetchMessage} />
  }

  const isSent = message.senderId === currentUserId
  const otherUserName = isSent ? message.recipientName : message.senderName

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Messages", href: "/messages" },
          { label: message.subject || "Message" },
        ]}
      />

      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">
            {message.subject || "(No subject)"}
          </h1>
          <p className="text-slate-600 mt-1">Message Details</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/messages")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          {!replying && (
            <Button onClick={() => setReplying(true)}>
              <Reply className="mr-2 h-4 w-4" />
              Reply
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Message */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-start">
                <CardTitle>Message</CardTitle>
                {!message.isRead && (
                  <Badge variant="info">Unread</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <Label className="text-slate-500">From</Label>
                  <p className="font-medium flex items-center gap-2 mt-1">
                    <User className="h-4 w-4" />
                    {message.senderName}
                  </p>
                </div>
                <div>
                  <Label className="text-slate-500">To</Label>
                  <p className="font-medium flex items-center gap-2 mt-1">
                    <User className="h-4 w-4" />
                    {message.recipientName}
                  </p>
                </div>
                <div>
                  <Label className="text-slate-500">Date</Label>
                  <p className="font-medium flex items-center gap-2 mt-1">
                    <Calendar className="h-4 w-4" />
                    {new Date(message.createdAt).toLocaleString()}
                  </p>
                </div>
                {message.readAt && (
                  <div>
                    <Label className="text-slate-500">Read</Label>
                    <p className="font-medium flex items-center gap-2 mt-1">
                      <Calendar className="h-4 w-4" />
                      {new Date(message.readAt).toLocaleString()}
                    </p>
                  </div>
                )}
              </div>

              {message.contractId && (
                <div>
                  <Label className="text-slate-500">Related Contract</Label>
                  <p className="font-medium flex items-center gap-2 mt-1">
                    <LinkIcon className="h-4 w-4" />
                    <Button
                      variant="link"
                      className="p-0 h-auto"
                      onClick={() => router.push(`/contracts/${message.contractId}`)}
                    >
                      View Contract
                    </Button>
                  </p>
                </div>
              )}

              {message.shipmentId && (
                <div>
                  <Label className="text-slate-500">Related Shipment</Label>
                  <p className="font-medium flex items-center gap-2 mt-1">
                    <LinkIcon className="h-4 w-4" />
                    <Button
                      variant="link"
                      className="p-0 h-auto"
                      onClick={() => router.push(`/shipments/${message.shipmentId}`)}
                    >
                      View Shipment
                    </Button>
                  </p>
                </div>
              )}

              <div className="border-t pt-4">
                <Label className="text-slate-500">Message</Label>
                <div className="mt-2 whitespace-pre-wrap text-slate-900">
                  {message.body}
                </div>
              </div>

              {message.attachments && message.attachments.length > 0 && (
                <div className="border-t pt-4">
                  <Label className="text-slate-500 mb-2 block">Attachments</Label>
                  <div className="space-y-2">
                    {message.attachments.map((attachment, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-slate-500" />
                        <a
                          href={attachment.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          {attachment.name}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Reply Form */}
          {replying && (
            <Card>
              <CardHeader>
                <CardTitle>Reply</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="reply-to">To</Label>
                  <Select value={replyRecipientId} onValueChange={setReplyRecipientId}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {users
                        .filter((u) => u.id !== currentUserId)
                        .map((user) => (
                          <SelectItem key={user.id} value={user.id}>
                            {user.name || user.email}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="reply-subject">Subject</Label>
                  <Input
                    id="reply-subject"
                    value={replySubject}
                    onChange={(e) => setReplySubject(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="reply-body">Message</Label>
                  <Textarea
                    id="reply-body"
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Type your reply here..."
                    rows={8}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => {
                    setReplying(false)
                    setReplyBody("")
                  }}>
                    Cancel
                  </Button>
                  <Button onClick={handleSendReply}>
                    <Mail className="mr-2 h-4 w-4" />
                    Send Reply
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
