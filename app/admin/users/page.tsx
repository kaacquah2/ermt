"use client"

import { Table } from "@/components/table-component"
import { StatusBadge } from "@/components/status-badge"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { Shield, Loader2 } from "lucide-react"
import { CreateUserDialog } from "@/components/admin/create-user-dialog"

interface User {
  id: string
  name: string | null
  email: string
  role: string
  department: string | null
  isActive: boolean
  createdAt: string
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [createUserOpen, setCreateUserOpen] = useState(false)
  const [forceResetDialogOpen, setForceResetDialogOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [resetReason, setResetReason] = useState("")
  const [resetting, setResetting] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    fetchUsers()
  }, [])

  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/users')
      if (response.ok) {
        const data = await response.json()
        setUsers(data)
      }
    } catch (error) {
      console.error('Error fetching users:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleForceReset = (user: User) => {
    setSelectedUser(user)
    setResetReason("")
    setForceResetDialogOpen(true)
  }

  const confirmForceReset = async () => {
    if (!selectedUser) return

    try {
      setResetting(true)
      const response = await fetch(`/api/users/${selectedUser.id}/force-password-reset`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: resetReason || "Administrative action",
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast({
          title: "Password reset forced",
          description: `User ${selectedUser.email} will receive a password reset email.`,
        })
        setForceResetDialogOpen(false)
        setSelectedUser(null)
        setResetReason("")
        // Refresh users list
        fetchUsers()
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to force password reset",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error forcing password reset:", error)
      toast({
        title: "Error",
        description: "Failed to force password reset",
        variant: "destructive",
      })
    } finally {
      setResetting(false)
    }
  }

  if (loading) {
    return <div className="p-6">Loading...</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">User Management</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">Manage system users and their access</p>
        </div>
        <Button onClick={() => setCreateUserOpen(true)}>
          + Add User
        </Button>
      </div>

      <Table
        columns={[
          { header: "Name", accessor: "name" },
          { header: "Email", accessor: "email" },
          { header: "Role", accessor: "role", render: (v) => <span className="capitalize">{v?.replace("-", " ")}</span> },
          { header: "Department", accessor: "department", render: (v) => v ? <span className="capitalize">{v.replace("-", " ")}</span> : "-" },
          { header: "Status", accessor: "isActive", render: (v) => <StatusBadge status={v ? "active" : "inactive"} /> },
          { header: "Created", accessor: "createdAt", render: (v) => new Date(v).toLocaleDateString() },
          {
            header: "Actions",
            accessor: "id",
            render: (value: any, user: User) => (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleForceReset(user)}
                disabled={!user.isActive}
                className="gap-2"
              >
                <Shield className="h-4 w-4" />
                Force Reset
              </Button>
            ),
          },
        ]}
        data={users}
      />

      <CreateUserDialog open={createUserOpen} onOpenChange={setCreateUserOpen} onCreated={fetchUsers} />

      {/* Force Password Reset Dialog */}
      <Dialog open={forceResetDialogOpen} onOpenChange={setForceResetDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Force Password Reset</DialogTitle>
            <DialogDescription>
              Force user <strong>{selectedUser?.email}</strong> to reset their password. They will receive an email notification.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reason">Reason (Optional)</Label>
              <Input
                id="reason"
                placeholder="e.g., Security incident, Role change, Policy enforcement"
                value={resetReason}
                onChange={(e) => setResetReason(e.target.value)}
              />
              <p className="text-xs text-slate-500">
                This reason will be logged in the audit trail for compliance purposes.
              </p>
            </div>
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
              <p className="text-sm text-yellow-800 dark:text-yellow-200">
                <strong>Note:</strong> The user will be required to reset their password before their next login attempt. All active sessions will be invalidated.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setForceResetDialogOpen(false)
                setSelectedUser(null)
                setResetReason("")
              }}
              disabled={resetting}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmForceReset}
              disabled={resetting}
              className="gap-2"
            >
              {resetting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Resetting...
                </>
              ) : (
                <>
                  <Shield className="h-4 w-4" />
                  Force Reset
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
