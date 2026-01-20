"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { Shield, Save } from "lucide-react"
import { hasPermission, PERMISSIONS, type Permission, type UserRole } from "@/lib/rbac"
import { ROLES } from "@/lib/roles"

// Get all permissions from rbac
const allPermissions: Permission[] = [...PERMISSIONS]

const allRoles: UserRole[] = [...ROLES]

export default function PermissionsPage() {
  const [selectedRole, setSelectedRole] = useState<UserRole>('Producer (Local Supplier)')
  const [selectedPermissions, setSelectedPermissions] = useState<Set<Permission>>(new Set())
  const { toast } = useToast()

  useEffect(() => {
    // Load current permissions for selected role
    const currentPermissions = new Set<Permission>()
    allPermissions.forEach((perm) => {
      if (hasPermission(selectedRole, perm)) {
        currentPermissions.add(perm)
      }
    })
    setSelectedPermissions(currentPermissions)
  }, [selectedRole])

  const handlePermissionToggle = (permission: Permission) => {
    setSelectedPermissions((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(permission)) {
        newSet.delete(permission)
      } else {
        newSet.add(permission)
      }
      return newSet
    })
  }

  const handleSave = async () => {
    // In production, this would update the role permissions in the database
    toast({
      title: "Note",
      description: "Permission management UI is ready. Database integration needed for persistence.",
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Permission Management</h1>
        <p className="text-slate-600 mt-1">Manage permissions for different user roles</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            <CardTitle>Role Permissions</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <Label htmlFor="role">Select Role</Label>
            <Select value={selectedRole} onValueChange={(value: UserRole) => setSelectedRole(value)}>
              <SelectTrigger className="mt-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {allRoles.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="mb-4 block">Permissions</Label>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-96 overflow-y-auto p-4 border rounded-lg">
              {allPermissions.map((permission) => (
                <div key={permission} className="flex items-center space-x-2">
                  <Checkbox
                    id={permission}
                    checked={selectedPermissions.has(permission)}
                    onCheckedChange={() => handlePermissionToggle(permission)}
                  />
                  <Label htmlFor={permission} className="cursor-pointer text-sm capitalize">
                    {permission.replace('-', ' ')}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          <Button onClick={handleSave} className="w-full">
            <Save className="mr-2 h-4 w-4" />
            Save Permissions
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
