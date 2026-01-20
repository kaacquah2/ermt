"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const contractSchema = z.object({
  producerId: z.string().min(1, "Producer is required"),
  buyerId: z.string().min(1, "Buyer is required"),
  quantity: z.string().min(1, "Quantity is required"),
  unit: z.string().min(1, "Unit is required"),
  commodity: z.string().min(1, "Commodity is required"),
  unitPrice: z.string().min(1, "Unit price is required"),
  currency: z.string().default("USD"),
  destination: z.string().min(1, "Destination is required"),
  origin: z.string().default("Ghana"),
  shipDate: z.string().optional(),
  deliveryDate: z.string().optional(),
  paymentTerms: z.string().optional(),
  incoterms: z.string().optional(),
  notes: z.string().optional(),
})

type ContractFormValues = z.infer<typeof contractSchema>

export default function EditContractPage() {
  const params = useParams()
  const router = useRouter()
  const contractId = params.id as string
  const { toast } = useToast()
  const [producers, setProducers] = useState<Array<{ id: string; name: string }>>([])
  const [buyers, setBuyers] = useState<Array<{ id: string; name: string }>>([])
  const [loading, setLoading] = useState(true)

  const form = useForm<ContractFormValues>({
    resolver: zodResolver(contractSchema),
  })

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [contractRes, producersRes, buyersRes] = await Promise.all([
          fetch(`/api/contracts/${contractId}`),
          fetch("/api/producers"),
          fetch("/api/buyers"),
        ])

        if (contractRes.ok) {
          const contract = await contractRes.json()
          form.reset({
            producerId: contract.producerId,
            buyerId: contract.buyerId,
            quantity: contract.quantity,
            unit: contract.unit,
            commodity: contract.commodity,
            unitPrice: contract.unitPrice,
            currency: contract.currency,
            destination: contract.destination,
            origin: contract.origin,
            shipDate: contract.shipDate ? contract.shipDate.split("T")[0] : "",
            deliveryDate: contract.deliveryDate ? contract.deliveryDate.split("T")[0] : "",
            paymentTerms: contract.paymentTerms || "",
            incoterms: contract.incoterms || "",
            notes: contract.notes || "",
          })
        }

        if (producersRes.ok) {
          const producersData = await producersRes.json()
          setProducers(producersData.map((p: any) => ({ id: p.id, name: p.name })))
        }

        if (buyersRes.ok) {
          const buyersData = await buyersRes.json()
          setBuyers(buyersData.map((b: any) => ({ id: b.id, name: b.name })))
        }
      } catch (error) {
        console.error("Error fetching data:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [contractId, form])

  const onSubmit = async (data: ContractFormValues) => {
    try {
      const quantity = Number(data.quantity)
      const unitPrice = Number(data.unitPrice)
      const totalValue = (quantity * unitPrice).toString()

      const response = await fetch(`/api/contracts/${contractId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...data,
          totalValue,
          shipDate: data.shipDate || null,
          deliveryDate: data.deliveryDate || null,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Contract updated successfully",
        })
        router.push(`/contracts/${contractId}`)
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to update contract",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error updating contract:", error)
      toast({
        title: "Error",
        description: "Failed to update contract",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="p-6 text-center text-slate-600">Loading...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <Button variant="outline" onClick={() => router.push(`/contracts/${contractId}`)}>
          ← Back
        </Button>
        <h1 className="text-3xl font-bold text-slate-900 mt-4">Edit Contract</h1>
        <p className="text-slate-600 mt-1">Update contract details</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Contract Details</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="producerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Producer *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select producer" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {producers.map((producer) => (
                            <SelectItem key={producer.id} value={producer.id}>
                              {producer.name}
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
                  name="buyerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Buyer *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select buyer" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {buyers.map((buyer) => (
                            <SelectItem key={buyer.id} value={buyer.id}>
                              {buyer.name}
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
                        <Input {...field} />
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
                        <Input type="number" step="0.01" {...field} />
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
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="unitPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit Price *</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Currency</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="USD">USD</SelectItem>
                          <SelectItem value="EUR">EUR</SelectItem>
                          <SelectItem value="GBP">GBP</SelectItem>
                          <SelectItem value="GHS">GHS</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="origin"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Origin</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="destination"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Destination *</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="shipDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ship Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="deliveryDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Delivery Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="paymentTerms"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Payment Terms</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="incoterms"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Incoterms</FormLabel>
                      <FormControl>
                        <Input {...field} />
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
                      <textarea
                        className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-4">
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Updating..." : "Update Contract"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push(`/contracts/${contractId}`)}
                >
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
