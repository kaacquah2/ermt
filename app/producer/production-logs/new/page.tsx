"use client"

import { useEffect, useMemo, useState } from "react"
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
  logDate: z.string().min(1, "Log date is required"),
  quantity: z.string().min(1, "Quantity is required"),
  unit: z.string().min(1, "Unit is required"),
  contractId: z.string().optional(),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface ContractOption {
  id: string
  contractNumber: string
  status: string
}

export default function NewProductionLogPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [contracts, setContracts] = useState<ContractOption[]>([])
  const [loadingContracts, setLoadingContracts] = useState(true)

  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      logDate: today,
      unit: "kg",
    },
  })

  useEffect(() => {
    const fetchContracts = async () => {
      try {
        setLoadingContracts(true)
        const res = await fetch("/api/contracts?producer=true")
        if (!res.ok) return
        const data = await res.json()
        const list = Array.isArray(data) ? data : data.data || data.contracts || []
        setContracts(
          (list as any[]).map((c) => ({
            id: c.id,
            contractNumber: c.contractNumber,
            status: c.status,
          }))
        )
      } catch {
        // ignore
      } finally {
        setLoadingContracts(false)
      }
    }
    fetchContracts()
  }, [])

  const onSubmit = async (values: FormValues) => {
    try {
      const res = await fetch("/api/producer/production-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logDate: values.logDate,
          quantity: values.quantity,
          unit: values.unit,
          contractId: values.contractId || undefined,
          notes: values.notes || undefined,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to create production log")
      }
      const created = await res.json()
      toast({ title: "Created", description: "Production log created" })
      router.push(`/producer/production-logs/${created.id}`)
    } catch (e: any) {
      toast({
        title: "Error",
        description: e?.message || "Failed to create production log",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Button variant="outline" onClick={() => router.push("/producer/production-logs")}>
          ← Back
        </Button>
        <h1 className="text-3xl font-bold text-slate-900 mt-4">New Production Log</h1>
        <p className="text-slate-600 mt-1">Create a daily production entry and then attach photo + GPS evidence.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Log Details</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="logDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date *</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantity *</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" placeholder="0.00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="unit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select unit" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="kg">Kilograms (kg)</SelectItem>
                          <SelectItem value="tonnes">Tonnes</SelectItem>
                          <SelectItem value="bags">Bags</SelectItem>
                          <SelectItem value="pieces">Pieces</SelectItem>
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
                      <Select
                        onValueChange={(v) => field.onChange(v === "__none__" ? "" : v)}
                        defaultValue={field.value || "__none__"}
                        disabled={loadingContracts}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={loadingContracts ? "Loading..." : "Select contract"} />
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
              </div>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea className="min-h-[100px]" placeholder="Add notes..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-3">
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Creating..." : "Create Log"}
                </Button>
                <Button type="button" variant="outline" onClick={() => router.push("/producer/production-logs")}>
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

