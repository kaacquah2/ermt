"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { Shield, Monitor, Search, LogOut, Loader2, AlertTriangle } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface Session {
  id: string
  sessionToken: string
  userId: string
  userName: string | null
  userEmail: string
  roleAtLogin: string
  deviceId: string | null
  deviceName: string | null
  ipAddress: string | null
  location: string | null
  userAgent: string | null
  createdAt: string
  lastActivityAt: string
  expires: string
  revokedAt: string | null
}

export default function AdminSessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [showRevokeDialog, setShowRevokeDialog] = useState(false)
  const [targetSession, setTargetSession] = useState<Session | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    fetchSessions()
  }, [])

  const fetchSessions = async () => {
    try {
      const response = await fetch('/api/admin/sessions')
      if (response.ok) {
        const data = await response.json()
        setSessions(data)
      }
    } catch (error) {
      console.error('Error fetching sessions:', error)
      toast({
        title: "Error",
        description: "Failed to load sessions",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleRevokeSession = async (session: Session) => {
    setTargetSession(session)
    setShowRevokeDialog(true)
  }

  const confirmRevoke = async () => {
    if (!targetSession) return

    try {
      setRevokingId(targetSession.id)
      const response = await fetch(`/api/admin/sessions/${targetSession.id}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: `Session revoked for ${targetSession.userEmail}`,
        })
        setShowRevokeDialog(false)
        setTargetSession(null)
        fetchSessions()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to revoke session",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error('Error revoking session:', error)
      toast({
        title: "Error",
        description: "Failed to revoke session",
        variant: "destructive",
      })
    } finally {
      setRevokingId(null)
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString()
  }

  const getTimeAgo = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    
    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    const diffDays = Math.floor(diffHours / 24)
    return `${diffDays}d ago`
  }

  const filteredSessions = sessions.filter(session => {
    if (!searchTerm) return true
    const search = searchTerm.toLowerCase()
    return (
      session.userEmail.toLowerCase().includes(search) ||
      session.userName?.toLowerCase().includes(search) ||
      session.ipAddress?.toLowerCase().includes(search) ||
      session.deviceName?.toLowerCase().includes(search) ||
      session.roleAtLogin.toLowerCase().includes(search)
    )
  })

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-200 rounded w-1/3" />
          <div className="h-64 bg-slate-200 rounded" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Session Management</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">
          Monitor and manage all active user sessions across the platform
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Active Sessions</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by user, email, IP..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <CardDescription>
            {filteredSessions.length} active session{filteredSessions.length !== 1 ? 's' : ''}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredSessions.length === 0 ? (
            <div className="text-center py-8">
              <Shield className="h-12 w-12 text-slate-400 mx-auto mb-4" />
              <p className="text-slate-600 dark:text-slate-400">No active sessions found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSessions.map((session) => {
                const isRevoked = session.revokedAt !== null
                const isExpired = new Date(session.expires) < new Date()

                return (
                  <div
                    key={session.id}
                    className={`p-4 border rounded-lg ${isRevoked || isExpired ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                            <Monitor className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold">
                                {session.userName || 'Unknown User'}
                              </h3>
                              {isRevoked && (
                                <span className="px-2 py-0.5 bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-xs font-medium rounded">
                                  Revoked
                                </span>
                              )}
                              {isExpired && (
                                <span className="px-2 py-0.5 bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 text-xs font-medium rounded">
                                  Expired
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                              {session.userEmail}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              {session.deviceName || 'Unknown Device'} • {session.userAgent || 'Unknown browser'}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3 text-sm">
                          <div>
                            <p className="text-slate-500 text-xs">IP Address</p>
                            <p className="font-medium">{session.ipAddress || 'N/A'}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs">Location</p>
                            <p className="font-medium">{session.location || 'Unknown'}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs">Last Activity</p>
                            <p className="font-medium">{getTimeAgo(session.lastActivityAt)}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs">Role</p>
                            <p className="font-medium capitalize">{session.roleAtLogin?.replace('-', ' ')}</p>
                          </div>
                        </div>
                      </div>

                      {!isRevoked && !isExpired && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRevokeSession(session)}
                          disabled={revokingId === session.id}
                          className="gap-2"
                        >
                          {revokingId === session.id ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Revoking...
                            </>
                          ) : (
                            <>
                              <LogOut className="h-4 w-4" />
                              Force Logout
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={showRevokeDialog} onOpenChange={setShowRevokeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Force Logout User?</AlertDialogTitle>
            <AlertDialogDescription>
              This will immediately revoke the session for <strong>{targetSession?.userEmail}</strong>.
              The user will be logged out and will need to log in again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setTargetSession(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmRevoke}
              className="bg-red-600 hover:bg-red-700"
            >
              {revokingId ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Revoking...
                </>
              ) : (
                'Force Logout'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
