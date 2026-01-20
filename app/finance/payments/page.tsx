"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { RefreshButton } from "@/components/action-buttons"

interface Payment {
  id: string
  paymentNumber: string
  invoiceId: string
  amount: string
  currency: string
  status: string
  paymentMethod: string
  paymentDate?: string | null
  transactionId?: string | null
  bankReference?: string | null
  createdAt: string
}

interface Invoice {
  id: string
  invoiceNumber: string
}

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [invoices, setInvoices] = useState<Record<string, Invoice>>({})
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ total: 0, completed: 0, pending: 0 })
  const { toast } = useToast()
  const router = useRouter()

  const fetchPayments = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/payments")
      if (response.ok) {
        const data = await response.json()
        setPayments(data)

        // Calculate stats
        const total = data.reduce((sum: number, p: Payment) => sum + Number(p.amount), 0)
        const completed = data
          .filter((p: Payment) => p.status === "completed")
          .reduce((sum: number, p: Payment) => sum + Number(p.amount), 0)
        const pending = data
          .filter((p: Payment) => p.status === "pending" || p.status === "processing")
          .reduce((sum: number, p: Payment) => sum + Number(p.amount), 0)

        setStats({ total, completed, pending })

        // Fetch invoice numbers
        const invoiceIds = [...new Set(data.map((p: Payment) => p.invoiceId))]
        const invoicePromises = invoiceIds.map((id) =>
          fetch(`/api/invoices/${id}`).then((res) => res.json())
        )
        const invoiceData = await Promise.all(invoicePromises)
        const invoiceMap: Record<string, Invoice> = {}
        invoiceData.forEach((inv) => {
          invoiceMap[inv.id] = inv
        })
        setInvoices(invoiceMap)
      } else {
        toast({
          title: "Error",
          description: "Failed to load payments",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching payments:", error)
      toast({
        title: "Error",
        description: "Failed to load payments",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPayments()
  }, [])

  const handleDelete = async (paymentId: string) => {
    if (!confirm("Are you sure you want to delete this payment?")) return

    try {
      const response = await fetch(`/api/payments/${paymentId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Payment deleted successfully",
        })
        fetchPayments()
      } else {
        toast({
          title: "Error",
          description: "Failed to delete payment",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error deleting payment:", error)
      toast({
        title: "Error",
        description: "Failed to delete payment",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Payments</h1>
            <p className="text-slate-600 mt-1">Manage payment records</p>
          </div>
        </div>
        <div className="p-6 text-center text-slate-600">Loading payments...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Payments</h1>
          <p className="text-slate-600 mt-1">Manage payment records</p>
        </div>
        <div className="flex gap-2">
          <RefreshButton onRefresh={fetchPayments} loading={loading} />
          <Button onClick={() => router.push("/finance/payments/new")}>
            + Record Payment
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-slate-600 mb-1">Total Payments</p>
            <p className="text-2xl font-bold text-slate-900">
              ${(stats.total / 1000000).toFixed(2)}M
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-slate-600 mb-1">Completed</p>
            <p className="text-2xl font-bold text-green-600">
              ${(stats.completed / 1000000).toFixed(2)}M
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-slate-600 mb-1">Pending</p>
            <p className="text-2xl font-bold text-amber-600">
              ${(stats.pending / 1000000).toFixed(2)}M
            </p>
          </CardContent>
        </Card>
      </div>

      {payments.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">No payments found</p>
          <Button onClick={() => router.push("/finance/payments/new")}>
            Record Your First Payment
          </Button>
        </div>
      ) : (
        <EnhancedTable
          columns={[
            { header: "Payment #", accessor: "paymentNumber", sortable: true },
            {
              header: "Invoice",
              accessor: "invoiceId",
              render: (id) => invoices[id]?.invoiceNumber || id.slice(0, 8) + "...",
            },
            {
              header: "Amount",
              accessor: "amount",
              render: (v, row) => `${row.currency} ${Number(v).toLocaleString()}`,
              sortable: true,
            },
            {
              header: "Method",
              accessor: "paymentMethod",
              sortable: true,
              filterable: true,
            },
            {
              header: "Date",
              accessor: "paymentDate",
              render: (v) => (v ? new Date(v).toLocaleDateString() : "N/A"),
              sortable: true,
            },
            {
              header: "Status",
              accessor: "status",
              render: (v) => <StatusBadge status={v} />,
              sortable: true,
              filterable: true,
              filterType: "select",
              filterOptions: [
                { label: "Pending", value: "pending" },
                { label: "Processing", value: "processing" },
                { label: "Completed", value: "completed" },
                { label: "Failed", value: "failed" },
                { label: "Refunded", value: "refunded" },
              ],
            },
            {
              header: "Actions",
              accessor: "id",
              sortable: false,
              render: (id, row) => (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      router.push(`/finance/invoices/${row.invoiceId}`)
                    }}
                  >
                    View Invoice
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      router.push(`/finance/payments/${id}/edit`)
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDelete(id)
                    }}
                  >
                    Delete
                  </Button>
                </div>
              ),
            },
          ]}
          data={payments}
          searchable={true}
          searchPlaceholder="Search payments..."
          pagination={true}
          pageSize={10}
        />
      )}
    </div>
  )
}
