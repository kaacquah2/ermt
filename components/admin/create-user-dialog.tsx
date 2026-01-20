'use client'

import { useEffect, useMemo, useState } from 'react'
import { ROLES, type UserRole } from '@/lib/roles'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { Copy, RefreshCw } from 'lucide-react'

type CreateUserDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: () => void
}

function randomFrom(set: string, b: Uint8Array, idx: number) {
  return set[b[idx] % set.length]
}

function generateTempPassword(length = 14) {
  // Ensures at least one of each category; uses WebCrypto for randomness.
  const lower = 'abcdefghijkmnopqrstuvwxyz'
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const digits = '23456789'
  const symbols = '!@#$%^&*_-+'
  const all = lower + upper + digits + symbols

  const n = Math.max(length, 12)
  const bytes = new Uint8Array(n + 8)
  crypto.getRandomValues(bytes)

  const chars: string[] = [
    randomFrom(lower, bytes, 0),
    randomFrom(upper, bytes, 1),
    randomFrom(digits, bytes, 2),
    randomFrom(symbols, bytes, 3),
  ]

  for (let i = 0; i < n - 4; i++) {
    chars.push(randomFrom(all, bytes, 4 + i))
  }

  // shuffle (Fisher–Yates)
  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[n + (i % 8)] % (i + 1)
    const tmp = chars[i]
    chars[i] = chars[j]
    chars[j] = tmp
  }

  return chars.join('')
}

export function CreateUserDialog({ open, onOpenChange, onCreated }: CreateUserDialogProps) {
  const { toast } = useToast()
  const roleOptions = useMemo(() => [...ROLES], [])

  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<UserRole | ''>('')
  const [tempPassword, setTempPassword] = useState('')
  const [creating, setCreating] = useState(false)
  const [createdUserEmail, setCreatedUserEmail] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setEmail('')
    setName('')
    setRole('')
    setTempPassword(generateTempPassword())
    setCreating(false)
    setCreatedUserEmail(null)
  }, [open])

  const canSubmit = !!email && !!role && !!tempPassword && !creating

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(tempPassword)
      toast({ title: 'Copied', description: 'Temporary password copied to clipboard.' })
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Could not copy password. Please copy manually.',
        variant: 'destructive',
      })
    }
  }

  const handleCreate = async () => {
    if (!canSubmit) return
    setCreating(true)
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          name: name || undefined,
          role,
          password: tempPassword,
          isActive: true,
        }),
      })

      const j = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(j?.error || 'Failed to create user')
      }

      setCreatedUserEmail(email)
      toast({
        title: 'User created',
        description: 'Temporary password is shown here once. Copy it before closing.',
      })
      onCreated?.()
    } catch (e) {
      toast({
        title: 'Create user failed',
        description: e instanceof Error ? e.message : 'Failed to create user',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const close = () => onOpenChange(false)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add User</DialogTitle>
          <DialogDescription>
            Create a new user account with a temporary password. The user will be required to change it on first login.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={creating || !!createdUserEmail}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              placeholder="Optional"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={creating || !!createdUserEmail}
            />
          </div>

          <div className="space-y-2">
            <Label>Role *</Label>
            <Select
              value={role}
              onValueChange={(v) => setRole(v as UserRole)}
              disabled={creating || !!createdUserEmail}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                {roleOptions.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tempPassword">Temporary password *</Label>
            <div className="flex gap-2">
              <Input
                id="tempPassword"
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                disabled={creating || !!createdUserEmail}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setTempPassword(generateTempPassword())}
                disabled={creating || !!createdUserEmail}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button type="button" variant="outline" onClick={copyPassword} disabled={!tempPassword}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            {createdUserEmail ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                User <span className="font-medium">{createdUserEmail}</span> was created. Copy the password before closing.
              </p>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                This password will not be shown again after you close this dialog.
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={close}>
            {createdUserEmail ? 'Done' : 'Cancel'}
          </Button>
          {!createdUserEmail && (
            <Button onClick={handleCreate} disabled={!canSubmit}>
              {creating ? 'Creating...' : 'Create user'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

