"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"

const schema = z.object({
  warehouseId: z.string().min(1, "Warehouse is required"),
  producerId: z.string().min(1, "Producer is required"),
  contractId: z.string().optional(),
  commodity: z.string().min(1, "Commodity is required"),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface Warehouse {
  id: string
  name: string
}
interface Producer {
  id: string
  name: string
}
interface Contract {
  id: string
  contractNumber: string
  status: string
  commodity?: string | null
}

export default function NewWarehouseIntakePage() {
  const router = useRouter()
  const { toast } = useToast()

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [producers, setProducers] = useState<Producer[]>([])
  const [contracts, setContracts] = useState<Contract[]>([])
  const [loading, setLoading] = useState(true)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {},
  })

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        const [wRes, pRes, cRes] = await Promise.all([fetch("/api/warehouses"), fetch("/api/producers"), fetch("/api/contracts")])
        if (wRes.ok) setWarehouses(await wRes.json())
        if (pRes.ok) setProducers(await pRes.json())
        if (cRes.ok) setContracts(await cRes.json())
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const onSubmit = async (values: FormValues) => {
    try {
      const res = await fetch("/api/warehouse/intakes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouseId: values.warehouseId,
          producerId: values.producerId,
          contractId: values.contractId || undefined,
          commodity: values.commodity,
          notes: values.notes || undefined,
        }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || "Failed to create intake")
      }
      const created = await res.json()
      toast({ title: "Created", description: "Warehouse intake created" })
      router.push(`/warehouse/intakes/${created.id}`)
    } catch (e: any) {
      toast({ title: "Error", description: e?.message || "Failed to create intake", variant: "destructive" })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Button variant="outline" onClick={() => router.push("/warehouse/intakes")}>
          ← Back
        </Button>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mt-4">New Intake</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">Create a receiving record, then capture weighbridge and generate batches.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Intake Details</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="warehouseId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Warehouse *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} disabled={loading}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={loading ? "Loading…" : "Select warehouse"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {warehouses.map((w) => (
                            <SelectItem key={w.id} value={w.id}>
                              {w.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="producerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Producer *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} disabled={loading}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={loading ? "Loading…" : "Select producer"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {producers.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contractId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contract (optional)</FormLabel>
                      <Select onValueChange={(v) => field.onChange(v === "__none__" ? "" : v)} defaultValue={field.value || "__none__"} disabled={loading}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={loading ? "Loading…" : "Select contract"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__none__">No contract</SelectItem>
                          {contracts.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.contractNumber} ({c.status})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="commodity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Commodity *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Cocoa Beans" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea className="min-h-[90px]" placeholder="Optional notes…" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-3">
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Creating…" : "Create Intake"}
                </Button>
                <Button type="button" variant="outline" onClick={() => router.push("/warehouse/intakes")}>
                  Cancel
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  )
}

