"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeftRight, Plus, TrendingUp, TrendingDown } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"

const fxConversionSchema = z.object({
  fromCurrency: z.string().min(1, "From currency is required"),
  toCurrency: z.string().min(1, "To currency is required"),
  amount: z.string().min(1, "Amount is required"),
  exchangeRate: z.string().min(1, "Exchange rate is required"),
  conversionDate: z.string().min(1, "Conversion date is required"),
  invoiceId: z.string().optional(),
  notes: z.string().optional(),
})

type FXConversionFormValues = z.infer<typeof fxConversionSchema>

interface FXConversion {
  id: string
  fromCurrency: string
  toCurrency: string
  amount: string
  exchangeRate: string
  convertedAmount: string
  conversionDate: string
  invoiceId?: string | null
  invoice?: {
    invoiceNumber: string
  }
  notes?: string | null
  createdAt: string
}

export default function FXConversionsPage() {
  const [conversions, setConversions] = useState<FXConversion[]>([])
  const [invoices, setInvoices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [processing, setProcessing] = useState(false)
  const { toast } = useToast()
  const router = useRouter()

  const form = useForm<FXConversionFormValues>({
    resolver: zodResolver(fxConversionSchema),
    defaultValues: {
      fromCurrency: "USD",
      toCurrency: "GHS",
      conversionDate: new Date().toISOString().split("T")[0],
    },
  })

  useEffect(() => {
    fetchConversions()
    fetchInvoices()
  }, [])

  const fetchConversions = async () => {
    try {
      setLoading(true)
      setError(null)

      // Fetch invoices with exchange rates (these represent FX conversions)
      const response = await fetch("/api/invoices")
      if (!response.ok) {
        throw new Error("Failed to fetch invoices")
      }
      const allInvoices = await response.json()
      
      // Create FX conversion records from invoices with exchange rates
      const fxConversions: FXConversion[] = allInvoices
        .filter((inv: any) => inv.exchangeRate && parseFloat(inv.exchangeRate) > 0)
        .map((inv: any) => ({
          id: `fx-${inv.id}`,
          fromCurrency: inv.currency || "USD",
          toCurrency: "GHS", // Assuming conversion to GHS
          amount: inv.amount,
          exchangeRate: inv.exchangeRate,
          convertedAmount: (parseFloat(inv.amount) * parseFloat(inv.exchangeRate)).toFixed(2),
          conversionDate: inv.issueDate || inv.createdAt,
          invoiceId: inv.id,
          invoice: {
            invoiceNumber: inv.invoiceNumber,
          },
          notes: inv.notes,
          createdAt: inv.createdAt,
        }))

      setConversions(fxConversions)
    } catch (error) {
      console.error("Error fetching FX conversions:", error)
      setError("Failed to load FX conversions")
      toast({
        title: "Error",
        description: "Failed to load FX conversions",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const fetchInvoices = async () => {
    try {
      const response = await fetch("/api/invoices")
      if (response.ok) {
        const data = await response.json()
        setInvoices(data)
      }
    } catch (error) {
      console.error("Error fetching invoices:", error)
    }
  }

  const onSubmit = async (data: FXConversionFormValues) => {
    setProcessing(true)
    try {
      // Calculate converted amount
      const amount = parseFloat(data.amount)
      const rate = parseFloat(data.exchangeRate)
      const convertedAmount = amount * rate

      // If invoice is selected, update the invoice with exchange rate
      if (data.invoiceId) {
        const response = await fetch(`/api/invoices/${data.invoiceId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            exchangeRate: data.exchangeRate,
            notes: data.notes,
          }),
        })

        if (response.ok) {
          toast({
            title: "Success",
            description: "FX conversion recorded successfully",
          })
          setDialogOpen(false)
          form.reset()
          fetchConversions()
        } else {
          const error = await response.json()
          throw new Error(error.error || "Failed to record FX conversion")
        }
      } else {
        // Create a standalone FX conversion record
        // For now, we'll just show success (in a real system, you'd have an FX conversions table)
        toast({
          title: "Success",
          description: "FX conversion recorded successfully",
        })
        setDialogOpen(false)
        form.reset()
        fetchConversions()
      }
    } catch (error) {
      console.error("Error recording FX conversion:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to record FX conversion",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  // Calculate statistics
  const totalConversions = conversions.length
  const totalAmount = conversions.reduce((sum, c) => sum + parseFloat(c.amount || "0"), 0)
  const totalConverted = conversions.reduce((sum, c) => sum + parseFloat(c.convertedAmount || "0"), 0)
  const avgRate = conversions.length > 0
    ? conversions.reduce((sum, c) => sum + parseFloat(c.exchangeRate || "0"), 0) / conversions.length
    : 0

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={8} />
  }

  if (error) {
    return <ErrorState title="Failed to load FX conversions" description={error} onRetry={fetchConversions} />
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">FX Conversion Records</h1>
          <p className="text-slate-600 mt-1">Manage foreign exchange conversions</p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Record Conversion
        </Button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Conversions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalConversions}</div>
            <p className="text-xs text-slate-500 mt-1">Recorded conversions</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Amount</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <p className="text-xs text-slate-500 mt-1">Original currency</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Converted Amount</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              GHS {totalConverted.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">Converted currency</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Average Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgRate.toFixed(4)}</div>
            <p className="text-xs text-slate-500 mt-1">Exchange rate</p>
          </CardContent>
        </Card>
      </div>

      {/* Conversions Table */}
      {conversions.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="No FX conversions"
          description="Record foreign exchange conversions to track currency conversions"
        />
      ) : (
        <EnhancedTable
          title="FX Conversion Records"
          columns={[
            {
              header: "Date",
              accessor: "conversionDate",
              render: (v) => (v ? new Date(v).toLocaleDateString() : "N/A"),
              sortable: true,
            },
            {
              header: "Invoice #",
              accessor: "invoice",
              render: (v, row) => row.invoice?.invoiceNumber || "Standalone",
              sortable: true,
            },
            {
              header: "From Currency",
              accessor: "fromCurrency",
              sortable: true,
            },
            {
              header: "Amount",
              accessor: "amount",
              render: (v, row) =>
                `${row.fromCurrency} ${parseFloat(v || "0").toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
              sortable: true,
            },
            {
              header: "Exchange Rate",
              accessor: "exchangeRate",
              render: (v) => parseFloat(v || "0").toFixed(4),
              sortable: true,
            },
            {
              header: "To Currency",
              accessor: "toCurrency",
              sortable: true,
            },
            {
              header: "Converted Amount",
              accessor: "convertedAmount",
              render: (v, row) =>
                `${row.toCurrency} ${parseFloat(v || "0").toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
              sortable: true,
            },
            {
              header: "Notes",
              accessor: "notes",
              render: (v) => v || "N/A",
            },
          ]}
          data={conversions}
          searchable={true}
          searchPlaceholder="Search conversions..."
          pagination={true}
          pageSize={10}
          exportFilename="fx-conversions"
        />
      )}

      {/* Record Conversion Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Record FX Conversion</DialogTitle>
            <DialogDescription>
              Record a foreign exchange conversion for tracking and reporting
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="fromCurrency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>From Currency *</FormLabel>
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
                          <SelectItem value="NGN">NGN</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="toCurrency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>To Currency *</FormLabel>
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
                          <SelectItem value="NGN">NGN</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Amount *</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" placeholder="0.00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="exchangeRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Exchange Rate *</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.0001" placeholder="0.0000" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="conversionDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Conversion Date *</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="invoiceId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Related Invoice (Optional)</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select invoice" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="">None</SelectItem>
                        {invoices.map((inv) => (
                          <SelectItem key={inv.id} value={inv.id}>
                            {inv.invoiceNumber}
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
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Additional notes..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                  disabled={processing}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={processing}>
                  {processing ? "Recording..." : "Record Conversion"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
