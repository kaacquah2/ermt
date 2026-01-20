"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"
import { Shield, Save, Loader2 } from "lucide-react"
import { ROLES } from "@/lib/roles"

interface PasswordPolicyConfig {
  minLength: number
  requireUppercase: boolean
  requireLowercase: boolean
  requireNumber: boolean
  requireSpecialChar: boolean
  maxHistoryReuse: number
  passwordExpiryDays?: number | null
  roleOverrides?: Record<string, {
    passwordExpiryDays?: number | null
  }>
}

const roles = [...ROLES]

// This is a client component - auth is handled by middleware
export default function PasswordPolicyPage() {
  return <PasswordPolicyClient />
}

function PasswordPolicyClient() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [policy, setPolicy] = useState<PasswordPolicyConfig>({
    minLength: 12,
    requireUppercase: true,
    requireLowercase: true,
    requireNumber: true,
    requireSpecialChar: true,
    maxHistoryReuse: 8,
    passwordExpiryDays: null,
    roleOverrides: {},
  })
  const { toast } = useToast()

  useEffect(() => {
    fetchPolicy()
  }, [])

  const fetchPolicy = async () => {
    try {
      const response = await fetch('/api/admin/password-policy')
      if (response.ok) {
        const data = await response.json()
        setPolicy(data)
      }
    } catch (error) {
      console.error('Error fetching password policy:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      const response = await fetch('/api/admin/password-policy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(policy),
      })

      if (response.ok) {
        toast({
          title: 'Success',
          description: 'Password policy updated successfully',
        })
      } else {
        const error = await response.json()
        toast({
          title: 'Error',
          description: error.error || 'Failed to update password policy',
          variant: 'destructive',
        })
      }
    } catch (error) {
      console.error('Error saving password policy:', error)
      toast({
        title: 'Error',
        description: 'Failed to update password policy',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const updateRoleOverride = (role: string, expiryDays: number | null) => {
    setPolicy(prev => ({
      ...prev,
      roleOverrides: {
        ...prev.roleOverrides,
        [role]: {
          passwordExpiryDays: expiryDays,
        },
      },
    }))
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
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Password Policy</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">
          Configure system-wide password requirements and role-based overrides
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Default Password Policy
          </CardTitle>
          <CardDescription>
            These rules apply to all users unless overridden by role-specific settings
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="minLength">Minimum Length</Label>
              <Input
                id="minLength"
                type="number"
                min="8"
                max="32"
                value={policy.minLength}
                onChange={(e) => setPolicy(prev => ({ ...prev, minLength: parseInt(e.target.value) || 12 }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxHistoryReuse">Password History (block last N)</Label>
              <Input
                id="maxHistoryReuse"
                type="number"
                min="0"
                max="20"
                value={policy.maxHistoryReuse}
                onChange={(e) => setPolicy(prev => ({ ...prev, maxHistoryReuse: parseInt(e.target.value) || 8 }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="passwordExpiryDays">Password Expiry (days)</Label>
              <Input
                id="passwordExpiryDays"
                type="number"
                min="0"
                placeholder="No expiry (leave empty or 0)"
                value={policy.passwordExpiryDays || ''}
                onChange={(e) => {
                  const value = e.target.value
                  setPolicy(prev => ({ 
                    ...prev, 
                    passwordExpiryDays: value === '' || value === '0' ? null : parseInt(value) || null 
                  }))
                }}
              />
              <p className="text-xs text-slate-500">Leave empty or 0 for no expiry</p>
            </div>
          </div>

          <div className="space-y-4">
            <Label>Password Requirements</Label>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="requireUppercase" className="font-normal">Require uppercase letter</Label>
                <Switch
                  id="requireUppercase"
                  checked={policy.requireUppercase}
                  onCheckedChange={(checked) => setPolicy(prev => ({ ...prev, requireUppercase: checked }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="requireLowercase" className="font-normal">Require lowercase letter</Label>
                <Switch
                  id="requireLowercase"
                  checked={policy.requireLowercase}
                  onCheckedChange={(checked) => setPolicy(prev => ({ ...prev, requireLowercase: checked }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="requireNumber" className="font-normal">Require number</Label>
                <Switch
                  id="requireNumber"
                  checked={policy.requireNumber}
                  onCheckedChange={(checked) => setPolicy(prev => ({ ...prev, requireNumber: checked }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="requireSpecialChar" className="font-normal">Require special character</Label>
                <Switch
                  id="requireSpecialChar"
                  checked={policy.requireSpecialChar}
                  onCheckedChange={(checked) => setPolicy(prev => ({ ...prev, requireSpecialChar: checked }))}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Role-Based Overrides</CardTitle>
          <CardDescription>
            Set password expiry for specific roles (overrides default policy)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {roles.map(role => {
              const override = policy.roleOverrides?.[role]
              const expiryDays = override?.passwordExpiryDays ?? null
              
              return (
                <div key={role} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <Label className="font-medium capitalize">{role.replace('-', ' ')}</Label>
                    <p className="text-xs text-slate-500">Password expiry override</p>
                  </div>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Use default"
                    className="w-32"
                    value={expiryDays || ''}
                    onChange={(e) => {
                      const value = e.target.value
                      updateRoleOverride(role, value === '' || value === '0' ? null : parseInt(value) || null)
                    }}
                  />
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save Policy
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
