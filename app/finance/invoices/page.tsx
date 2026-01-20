"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { RefreshButton } from "@/components/action-buttons"

interface Invoice {
  id: string
  invoiceNumber: string
  contractId: string
  buyerId: string
  amount: string
  currency: string
  issueDate: string
  dueDate: string
  status: string
  paidAmount?: string | null
  paymentDate?: string | null
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ totalRevenue: 0, paid: 0, outstanding: 0 })
  const { toast } = useToast()
  const router = useRouter()

  const fetchInvoices = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/invoices")
      if (response.ok) {
        const data = await response.json()
        setInvoices(data)
        
        // Calculate stats
        const totalRevenue = data.reduce((sum: number, inv: Invoice) => sum + Number(inv.amount), 0)
        const paid = data
          .filter((inv: Invoice) => inv.status === "paid")
          .reduce((sum: number, inv: Invoice) => sum + Number(inv.amount), 0)
        const outstanding = data
          .filter((inv: Invoice) => inv.status !== "paid" && inv.status !== "cancelled")
          .reduce((sum: number, inv: Invoice) => {
            const amount = Number(inv.amount)
            const paidAmount = Number(inv.paidAmount || 0)
            return sum + (amount - paidAmount)
          }, 0)
        
        setStats({ totalRevenue, paid, outstanding })
      } else {
        toast({
          title: "Error",
          description: "Failed to load invoices",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching invoices:", error)
      toast({
        title: "Error",
        description: "Failed to load invoices",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchInvoices()
  }, [])

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchInvoices()
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  const handleSend = async (invoiceId: string) => {
    // Optimistic update - update status immediately
    const invoiceToUpdate = invoices.find((inv) => inv.id === invoiceId)
    if (invoiceToUpdate) {
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceId ? { ...inv, status: "sent" } : inv))
      )
    }

    try {
      const response = await fetch(`/api/invoices/${invoiceId}/send`, {
        method: "POST",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Invoice sent successfully",
        })
        // Refetch to ensure consistency
        fetchInvoices()
      } else {
        // Rollback on error
        if (invoiceToUpdate) {
          setInvoices((prev) =>
            prev.map((inv) => (inv.id === invoiceId ? invoiceToUpdate : inv))
          )
        }
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to send invoice",
          variant: "destructive",
        })
      }
    } catch (error) {
      // Rollback on error
      if (invoiceToUpdate) {
        setInvoices((prev) =>
          prev.map((inv) => (inv.id === invoiceId ? invoiceToUpdate : inv))
        )
      }
      console.error("Error sending invoice:", error)
      toast({
        title: "Error",
        description: "Failed to send invoice. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleDelete = async (invoiceId: string) => {
    if (!confirm("Are you sure you want to delete this invoice?")) return

    // Optimistic update - remove from UI immediately
    const invoiceToDelete = invoices.find((inv) => inv.id === invoiceId)
    setInvoices((prev) => prev.filter((inv) => inv.id !== invoiceId))
    // Update stats optimistically
    if (invoiceToDelete) {
      setStats((prev) => ({
        totalRevenue: prev.totalRevenue - Number(invoiceToDelete.amount),
        paid: invoiceToDelete.status === "paid" ? prev.paid - Number(invoiceToDelete.amount) : prev.paid,
        outstanding:
          invoiceToDelete.status !== "paid" && invoiceToDelete.status !== "cancelled"
            ? prev.outstanding - (Number(invoiceToDelete.amount) - Number(invoiceToDelete.paidAmount || 0))
            : prev.outstanding,
      }))
    }

    try {
      const response = await fetch(`/api/invoices/${invoiceId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Invoice deleted successfully",
        })
        // Refetch to ensure consistency
        fetchInvoices()
      } else {
        // Rollback on error
        if (invoiceToDelete) {
          setInvoices((prev) => [...prev, invoiceToDelete].sort((a, b) => 
            a.invoiceNumber.localeCompare(b.invoiceNumber)
          ))
          setStats((prev) => ({
            totalRevenue: prev.totalRevenue + Number(invoiceToDelete.amount),
            paid: invoiceToDelete.status === "paid" ? prev.paid + Number(invoiceToDelete.amount) : prev.paid,
            outstanding:
              invoiceToDelete.status !== "paid" && invoiceToDelete.status !== "cancelled"
                ? prev.outstanding + (Number(invoiceToDelete.amount) - Number(invoiceToDelete.paidAmount || 0))
                : prev.outstanding,
          }))
        }
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to delete invoice",
          variant: "destructive",
        })
      }
    } catch (error) {
      // Rollback on error
      if (invoiceToDelete) {
        setInvoices((prev) => [...prev, invoiceToDelete].sort((a, b) => 
          a.invoiceNumber.localeCompare(b.invoiceNumber)
        ))
        setStats((prev) => ({
          totalRevenue: prev.totalRevenue + Number(invoiceToDelete.amount),
          paid: invoiceToDelete.status === "paid" ? prev.paid + Number(invoiceToDelete.amount) : prev.paid,
          outstanding:
            invoiceToDelete.status !== "paid" && invoiceToDelete.status !== "cancelled"
              ? prev.outstanding + (Number(invoiceToDelete.amount) - Number(invoiceToDelete.paidAmount || 0))
              : prev.outstanding,
        }))
      }
      console.error("Error deleting invoice:", error)
      toast({
        title: "Error",
        description: "Failed to delete invoice. Please try again.",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Invoices</h1>
            <p className="text-slate-600 mt-1">Manage and track payments</p>
          </div>
        </div>
        <div className="p-6 text-center text-slate-600">Loading invoices...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Invoices</h1>
          <p className="text-slate-600 mt-1">Manage and track payments</p>
        </div>
        <div className="flex gap-2">
          <RefreshButton onRefresh={fetchInvoices} loading={loading} />
          <Button onClick={() => router.push("/finance/invoices/new")}>
            + Create Invoice
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <p className="text-slate-600 mb-1">Total Revenue</p>
          <p className="text-2xl font-bold text-slate-900">
            ${(stats.totalRevenue / 1000000).toFixed(2)}M
          </p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <p className="text-slate-600 mb-1">Paid</p>
          <p className="text-2xl font-bold text-green-600">
            ${(stats.paid / 1000000).toFixed(2)}M
          </p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <p className="text-slate-600 mb-1">Outstanding</p>
          <p className="text-2xl font-bold text-amber-600">
            ${(stats.outstanding / 1000000).toFixed(2)}M
          </p>
        </div>
      </div>

      {invoices.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">No invoices found</p>
          <Button onClick={() => router.push("/finance/invoices/new")}>
            Create Your First Invoice
          </Button>
        </div>
      ) : (
        <EnhancedTable
          columns={[
            { header: "Invoice #", accessor: "invoiceNumber", sortable: true },
            {
              header: "Contract",
              accessor: "contractId",
              render: (v) => v.slice(0, 12) + "...",
            },
            {
              header: "Amount",
              accessor: "amount",
              render: (v) => `$${Number(v).toLocaleString()}`,
              sortable: true,
            },
            {
              header: "Issued",
              accessor: "issueDate",
              render: (v) => new Date(v).toLocaleDateString(),
              sortable: true,
            },
            {
              header: "Due",
              accessor: "dueDate",
              render: (v) => new Date(v).toLocaleDateString(),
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
                { label: "Draft", value: "draft" },
                { label: "Pending", value: "pending" },
                { label: "Sent", value: "sent" },
                { label: "Partially Paid", value: "partially-paid" },
                { label: "Paid", value: "paid" },
                { label: "Overdue", value: "overdue" },
                { label: "Cancelled", value: "cancelled" },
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
                      router.push(`/finance/invoices/${id}`)
                    }}
                  >
                    View
                  </Button>
                  {row.status === "draft" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleSend(id)
                      }}
                    >
                      Send
                    </Button>
                  )}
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
          data={invoices}
          searchable={true}
          searchPlaceholder="Search invoices..."
          pagination={true}
          pageSize={10}
          onRowClick={(row) => router.push(`/finance/invoices/${row.id}`)}
        />
      )}
    </div>
  )
}
