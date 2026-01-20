"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { Shield, Monitor, MapPin, Clock, LogOut, CheckCircle2, AlertCircle, Loader2 } from "lucide-react"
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
  trusted: boolean | null
}

export default function UserSessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [showRevokeAll, setShowRevokeAll] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    fetchSessions()
  }, [])

  const fetchSessions = async () => {
    try {
      const response = await fetch('/api/sessions')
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

  const handleRevokeSession = async (sessionId: string) => {
    try {
      setRevokingId(sessionId)
      const response = await fetch(`/api/sessions?id=${sessionId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Session revoked successfully",
        })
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

  const handleRevokeAll = async () => {
    try {
      setRevokingId('all')
      const response = await fetch('/api/sessions?all=true', {
        method: 'DELETE',
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "All sessions revoked successfully",
        })
        setShowRevokeAll(false)
        fetchSessions()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to revoke sessions",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error('Error revoking all sessions:', error)
      toast({
        title: "Error",
        description: "Failed to revoke sessions",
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
    if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`
    const diffDays = Math.floor(diffHours / 24)
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`
  }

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
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Active Sessions</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Manage your active login sessions and devices
          </p>
        </div>
        {sessions.length > 1 && (
          <Button
            variant="outline"
            onClick={() => setShowRevokeAll(true)}
            className="gap-2"
          >
            <LogOut className="h-4 w-4" />
            Revoke All Other Sessions
          </Button>
        )}
      </div>

      {sessions.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <Shield className="h-12 w-12 text-slate-400 mx-auto mb-4" />
              <p className="text-slate-600 dark:text-slate-400">No active sessions</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {sessions.map((session) => {
            const isCurrent = session.revokedAt === null && new Date(session.expires) > new Date()
            const isRevoked = session.revokedAt !== null

            return (
              <Card key={session.id} className={isRevoked ? 'opacity-60' : ''}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                          <Monitor className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-lg">
                              {session.deviceName || 'Unknown Device'}
                            </h3>
                            {isCurrent && (
                              <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-xs font-medium rounded">
                                Current Session
                              </span>
                            )}
                            {isRevoked && (
                              <span className="px-2 py-0.5 bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-xs font-medium rounded">
                                Revoked
                              </span>
                            )}
                            {session.trusted && (
                              <span title="Trusted Device" aria-label="Trusted Device">
                                <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                            {session.userAgent || 'Unknown browser'}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                        {session.ipAddress && (
                          <div className="flex items-center gap-2 text-sm">
                            <MapPin className="h-4 w-4 text-slate-400" />
                            <span className="text-slate-600 dark:text-slate-400">
                              {session.ipAddress}
                            </span>
                            {session.location && (
                              <span className="text-slate-500">• {session.location}</span>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-sm">
                          <Clock className="h-4 w-4 text-slate-400" />
                          <span className="text-slate-600 dark:text-slate-400">
                            Last active: {getTimeAgo(session.lastActivityAt)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <Shield className="h-4 w-4 text-slate-400" />
                          <span className="text-slate-600 dark:text-slate-400 capitalize">
                            {session.roleAtLogin?.replace('-', ' ')}
                          </span>
                        </div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">
                          Created: {formatDate(session.createdAt)}
                        </div>
                      </div>
                    </div>

                    {!isRevoked && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRevokeSession(session.id)}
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
                            Revoke
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <AlertDialog open={showRevokeAll} onOpenChange={setShowRevokeAll}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke All Other Sessions?</AlertDialogTitle>
            <AlertDialogDescription>
              This will log you out from all other devices. Your current session will remain active.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevokeAll}
              className="bg-red-600 hover:bg-red-700"
            >
              {revokingId === 'all' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Revoking...
                </>
              ) : (
                'Revoke All'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
