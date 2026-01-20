"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { RichTextEditor } from "@/components/ui/rich-text-editor"
import { AutocompleteSelect } from "@/components/ui/autocomplete-select"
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

export default function NewContractClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const [producers, setProducers] = useState<Array<{ id: string; name: string; commodity?: string }>>([])
  const [buyers, setBuyers] = useState<Array<{ id: string; name: string }>>([])
  const [commodities, setCommodities] = useState<Array<{ commodity: string; unit: string; averagePrice: number; totalAvailable: number }>>([])
  const [pricingSuggestions, setPricingSuggestions] = useState<{ min: number; max: number; avg: number } | null>(null)
  const [availableQuantity, setAvailableQuantity] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  // Get URL parameters for pre-filling
  const prefillCommodity = searchParams ? searchParams.get("commodity") || "" : ""
  const prefillUnit = searchParams ? searchParams.get("unit") || "" : ""
  const prefillBuyerId = searchParams ? searchParams.get("buyerId") || "" : ""

  const form = useForm<ContractFormValues>({
    resolver: zodResolver(contractSchema),
    defaultValues: {
      currency: "USD",
      origin: "Ghana",
      commodity: prefillCommodity,
      unit: prefillUnit,
      buyerId: prefillBuyerId,
    },
  })

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [producersRes, buyersRes, commoditiesRes] = await Promise.all([
          fetch("/api/producers"),
          fetch("/api/buyers"),
          fetch("/api/sales/commodities"),
        ])

        if (producersRes.ok) {
          const producersData = await producersRes.json()
          setProducers(producersData.map((p: any) => ({ id: p.id, name: p.name, commodity: p.commodity })))
        }

        if (buyersRes.ok) {
          const buyersData = await buyersRes.json()
          setBuyers(buyersData.map((b: any) => ({ id: b.id, name: b.name })))
        }

        if (commoditiesRes.ok) {
          const commoditiesData = await commoditiesRes.json()
          setCommodities(commoditiesData.commodities || [])
        }
      } catch (error) {
        console.error("Error fetching data:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  // Watch for commodity changes to fetch pricing suggestions
  const watchedCommodity = form.watch("commodity")
  const watchedUnit = form.watch("unit")

  useEffect(() => {
    if (watchedCommodity && watchedUnit) {
      const commodityData = commodities.find(
        (c) => c.commodity.toLowerCase() === watchedCommodity.toLowerCase() && c.unit === watchedUnit
      )

      if (commodityData && commodityData.averagePrice > 0) {
        // Fetch detailed pricing history
        fetch(`/api/sales/pricing-history?commodity=${encodeURIComponent(watchedCommodity)}&months=6`)
          .then((res) => res.json())
          .then((data) => {
            if (data.commodities && data.commodities.length > 0) {
              const pricing = data.commodities[0]
              setPricingSuggestions({
                min: pricing.minPrice,
                max: pricing.maxPrice,
                avg: pricing.averagePrice,
              })
              setAvailableQuantity(commodityData.totalAvailable || null)
            }
          })
          .catch(console.error)
      } else {
        setPricingSuggestions(null)
        setAvailableQuantity(null)
      }
    }
  }, [watchedCommodity, watchedUnit, commodities])

  // Auto-calculate total value
  const watchedQuantity = form.watch("quantity")
  const watchedUnitPrice = form.watch("unitPrice")

  useEffect(() => {
    if (watchedQuantity && watchedUnitPrice) {
      const quantity = Number(watchedQuantity)
      const unitPrice = Number(watchedUnitPrice)
      if (quantity > 0 && unitPrice > 0) {
        // The total value will be calculated on submit, but we can show a preview
      }
    }
  }, [watchedQuantity, watchedUnitPrice])

  const onSubmit = async (data: ContractFormValues) => {
    try {
      // Calculate total value
      const quantity = Number(data.quantity)
      const unitPrice = Number(data.unitPrice)
      const totalValue = (quantity * unitPrice).toString()

      const response = await fetch("/api/contracts", {
        method: "POST",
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
        const contract = await response.json()
        toast({
          title: "Success",
          description: "Contract created successfully",
        })
        router.push(`/contracts/${contract.id}`)
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to create contract",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error creating contract:", error)
      toast({
        title: "Error",
        description: "Failed to create contract",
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
        <Button variant="outline" onClick={() => router.push("/contracts")}>
          ← Back
        </Button>
        <h1 className="text-3xl font-bold text-slate-900 mt-4">Create New Contract</h1>
        <p className="text-slate-600 mt-1">Fill in the details to create a new export contract</p>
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
                      <FormLabel helpText="Select the producer supplying the commodity">Producer *</FormLabel>
                      <FormControl>
                        <AutocompleteSelect
                          options={producers.map((p) => ({ label: p.name, value: p.id }))}
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Search and select producer..."
                          searchPlaceholder="Search producers..."
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="buyerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel helpText="Select the buyer purchasing the commodity">Buyer *</FormLabel>
                      <FormControl>
                        <AutocompleteSelect
                          options={buyers.map((b) => ({ label: b.name, value: b.id }))}
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Search and select buyer..."
                          searchPlaceholder="Search buyers..."
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="commodity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel helpText="Type of commodity being exported (e.g., Cocoa Beans, Cashew Nuts)">Commodity *</FormLabel>
                      <FormControl>
                        <AutocompleteSelect
                          options={commodities.map((c) => ({
                            label: `${c.commodity} (${c.unit})`,
                            value: c.commodity,
                          }))}
                          value={field.value}
                          onChange={(value) => {
                            field.onChange(value)
                            // Auto-set unit if commodity is selected
                            const selectedCommodity = commodities.find((c) => c.commodity === value)
                            if (selectedCommodity) {
                              form.setValue("unit", selectedCommodity.unit)
                            }
                          }}
                          placeholder="Search and select commodity..."
                          searchPlaceholder="Search commodities..."
                        />
                      </FormControl>
                      {pricingSuggestions && (
                        <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                          💡 Pricing suggestion: ${pricingSuggestions.avg.toFixed(2)} (Range: $
                          {pricingSuggestions.min.toFixed(2)} - ${pricingSuggestions.max.toFixed(2)})
                        </p>
                      )}
                      {availableQuantity !== null && (
                        <p className="text-sm text-green-600 dark:text-green-400 mt-1">
                          ✓ Available: {availableQuantity.toLocaleString()} {watchedUnit || "units"}
                        </p>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel helpText="Total quantity to be exported in the specified unit">Quantity *</FormLabel>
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
                      <FormControl>
                        <Input placeholder="e.g., tonnes, kg, cubic meters" {...field} />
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
                      <FormLabel helpText="Price per unit in the selected currency">Unit Price *</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder={pricingSuggestions ? pricingSuggestions.avg.toFixed(2) : "0.00"}
                          {...field}
                        />
                      </FormControl>
                      {pricingSuggestions && (
                        <div className="mt-1 p-2 bg-blue-50 dark:bg-blue-900/20 rounded text-sm">
                          <p className="text-blue-800 dark:text-blue-200">
                            <strong>Pricing Guide:</strong> Min ${pricingSuggestions.min.toFixed(2)} | Avg $
                            {pricingSuggestions.avg.toFixed(2)} | Max ${pricingSuggestions.max.toFixed(2)}
                          </p>
                        </div>
                      )}
                      {watchedQuantity &&
                        watchedUnitPrice &&
                        Number(watchedQuantity) > 0 &&
                        Number(watchedUnitPrice) > 0 && (
                          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                            Total Value:{" "}
                            <strong>
                              $
                              {(
                                Number(watchedQuantity) * Number(watchedUnitPrice)
                              ).toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </strong>
                          </p>
                        )}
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
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                        <Input placeholder="e.g., Belgium, Switzerland" {...field} />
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
                        <Input placeholder="e.g., L/C at sight, 30 days from B/L" {...field} />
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
                      <FormLabel helpText="International Commercial Terms defining responsibilities (FOB, CIF, EXW, etc.)">
                        Incoterms
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., FOB, CIF, EXW" {...field} />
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
                    <FormLabel helpText="Additional notes or comments about this contract">Notes</FormLabel>
                    <FormControl>
                      <RichTextEditor
                        value={field.value || ""}
                        onChange={field.onChange}
                        placeholder="Enter notes or comments..."
                        minHeight="120px"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-4">
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Creating..." : "Create Contract"}
                </Button>
                <Button type="button" variant="outline" onClick={() => router.push("/contracts")}>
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

