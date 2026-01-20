"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { StatCard } from "@/components/stat-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { usePermissions } from "@/hooks/use-permissions"

interface Warehouse {
  id: string
  name: string
  location?: string | null
  city?: string | null
  country?: string | null
  createdAt: string
}

interface Intake {
  id: string
  status: string
}

interface Batch {
  id: string
  status: string
}

export default function WarehouseDashboardPage() {
  const router = useRouter()
  const { toast } = useToast()
  const { has } = usePermissions()

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [intakes, setIntakes] = useState<Intake[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [loading, setLoading] = useState(true)

  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState("")
  const [newLocation, setNewLocation] = useState("")
  const [newCity, setNewCity] = useState("")
  const [newNotes, setNewNotes] = useState("")

  const canManageWarehouses = has("manage-warehouses" as any)

  const fetchData = async () => {
    try {
      setLoading(true)
      const [wRes, iRes, bRes] = await Promise.all([
        fetch("/api/warehouses"),
        fetch("/api/warehouse/intakes"),
        fetch("/api/warehouse/batches"),
      ])

      if (wRes.ok) setWarehouses(await wRes.json())
      if (iRes.ok) setIntakes(await iRes.json())
      if (bRes.ok) setBatches(await bRes.json())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const intakeCounts = useMemo(() => {
    const by: Record<string, number> = {}
    for (const i of intakes) by[i.status] = (by[i.status] || 0) + 1
    return by
  }, [intakes])

  const batchCounts = useMemo(() => {
    const by: Record<string, number> = {}
    for (const b of batches) by[b.status] = (by[b.status] || 0) + 1
    return by
  }, [batches])

  const createWarehouse = async () => {
    if (!newName.trim()) {
      toast({ title: "Name required", description: "Enter a warehouse name", variant: "destructive" })
      return
    }
    try {
      setCreating(true)
      const res = await fetch("/api/warehouses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          location: newLocation.trim() || undefined,
          city: newCity.trim() || undefined,
          notes: newNotes.trim() || undefined,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to create warehouse")
      }
      toast({ title: "Created", description: "Warehouse created" })
      setNewName("")
      setNewLocation("")
      setNewCity("")
      setNewNotes("")
      fetchData()
    } catch (e: any) {
      toast({ title: "Error", description: e?.message || "Failed to create warehouse", variant: "destructive" })
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Warehouse Dashboard</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">Intakes, weighbridge, batches, QR tracking and shrinkage</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => router.push("/warehouse/intakes")}>
            View Intakes
          </Button>
          <Button variant="outline" onClick={() => router.push("/warehouse/batches")}>
            View Batches
          </Button>
          <Button variant="outline" onClick={() => router.push("/warehouse/shrinkage")}>
            Shrinkage Report
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="text-slate-600 dark:text-slate-400">Loading…</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard label="Warehouses" value={warehouses.length} icon="🏭" color="blue" />
          <StatCard label="Intakes Pending" value={intakeCounts["pending"] || 0} icon="📥" color="amber" />
          <StatCard label="Intakes Weighed" value={intakeCounts["weighed"] || 0} icon="⚖️" color="blue" />
          <StatCard label="Batches Available" value={batchCounts["available"] || 0} icon="🏷️" color="green" />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button onClick={() => router.push("/warehouse/intakes/new")}>New Intake</Button>
          <Button variant="outline" onClick={() => fetchData()}>
            Refresh
          </Button>
        </CardContent>
      </Card>

      {canManageWarehouses && (
        <Card>
          <CardHeader>
            <CardTitle>Create Warehouse</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Warehouse Name *</Label>
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g., Tema Warehouse A" />
              </div>
              <div className="space-y-2">
                <Label>Location</Label>
                <Input value={newLocation} onChange={(e) => setNewLocation(e.target.value)} placeholder="e.g., Industrial Area" />
              </div>
              <div className="space-y-2">
                <Label>City</Label>
                <Input value={newCity} onChange={(e) => setNewCity(e.target.value)} placeholder="e.g., Tema" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Notes</Label>
                <Textarea value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="Optional notes…" />
              </div>
            </div>
            <Button onClick={createWarehouse} disabled={creating}>
              {creating ? "Creating…" : "Create Warehouse"}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

