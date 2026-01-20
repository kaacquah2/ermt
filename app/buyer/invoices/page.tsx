"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Table } from "@/components/table-component"
import { StatusBadge } from "@/components/status-badge"
import { useApi } from "@/hooks/use-api"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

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

interface Buyer {
  id: string
  userId?: string | null
  name: string
}

export default function BuyerInvoicesPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()
  const [buyerId, setBuyerId] = useState<string | null>(null)

  // First, get the buyer ID from the user's session
  const {
    data: buyers,
    loading: buyersLoading,
    error: buyersError,
  } = useApi<Buyer[]>({
    url: "/api/buyers",
    enabled: !!session?.user?.id,
  })

  useEffect(() => {
    if (buyers && session?.user?.id) {
      // Find buyer associated with current user
      const buyer = buyers.find((b) => b.userId === session.user.id)
      if (buyer) {
        setBuyerId(buyer.id)
      }
    }
  }, [buyers, session?.user?.id])

  // Fetch invoices - filter by buyerId if available
  const {
    data: allInvoices,
    loading: invoicesLoading,
    error: invoicesError,
    refetch: refetchInvoices,
  } = useApi<Invoice[]>({
    url: buyerId ? `/api/invoices?buyerId=${buyerId}` : "/api/invoices",
    enabled: true,
    refetchInterval: 30000, // Poll every 30 seconds
  })

  // Filter invoices for current buyer (if not already filtered by API)
  const invoices = buyerId
    ? allInvoices?.filter((inv) => inv.buyerId === buyerId) || []
    : allInvoices || []

  const loading = buyersLoading || invoicesLoading || !buyerId

  // Calculate stats
  const totalDue = invoices
    .filter((inv) => inv.status !== "paid" && inv.status !== "cancelled")
    .reduce((sum, inv) => {
      const amount = Number(inv.amount)
      const paid = Number(inv.paidAmount || 0)
      return sum + (amount - paid)
    }, 0)

  const paidThisMonth = invoices
    .filter((inv) => {
      if (inv.status !== "paid" && inv.paymentDate) {
        const paymentDate = new Date(inv.paymentDate)
        const now = new Date()
        return (
          paymentDate.getMonth() === now.getMonth() && paymentDate.getFullYear() === now.getFullYear()
        )
      }
      return inv.status === "paid"
    })
    .reduce((sum, inv) => sum + Number(inv.amount), 0)

  const pendingCount = invoices.filter(
    (inv) => inv.status !== "paid" && inv.status !== "cancelled"
  ).length

  useEffect(() => {
    if (buyersError || invoicesError) {
      toast({
        title: "Error",
        description: "Failed to load invoices",
        variant: "destructive",
      })
    }
  }, [buyersError, invoicesError, toast])

  if (loading && !invoices.length) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">My Invoices</h1>
          <p className="text-slate-600 mt-1">View and manage your invoices</p>
        </div>
        <Skeleton className="h-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">My Invoices</h1>
          <p className="text-slate-600 mt-1">View and manage your invoices</p>
        </div>
        <Button onClick={() => refetchInvoices()} variant="outline" disabled={invoicesLoading}>
          {invoicesLoading ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      {invoices.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">No invoices found</p>
          <p className="text-sm text-slate-500">Your invoices will appear here once they are created.</p>
        </div>
      ) : (
        <>
          <Table
            columns={[
              { header: "Invoice #", accessor: "invoiceNumber" },
              {
                header: "Contract",
                accessor: "contractId",
                render: (v) => v.slice(0, 12) + "...",
              },
              {
                header: "Amount",
                accessor: "amount",
                render: (v) => `$${Number(v).toLocaleString()}`,
              },
              {
                header: "Issued",
                accessor: "issueDate",
                render: (v) => new Date(v).toLocaleDateString(),
              },
              {
                header: "Due",
                accessor: "dueDate",
                render: (v) => new Date(v).toLocaleDateString(),
              },
              { header: "Status", accessor: "status", render: (v) => <StatusBadge status={v} /> },
            ]}
            data={invoices}
          />

          {/* Invoice Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <p className="text-slate-600 mb-1">Total Due</p>
              <p className="text-2xl font-bold text-slate-900">${totalDue.toLocaleString()}</p>
              <p className="text-xs text-slate-500 mt-2">{pendingCount} invoice{pendingCount !== 1 ? "s" : ""} pending</p>
            </div>
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <p className="text-slate-600 mb-1">Paid This Month</p>
              <p className="text-2xl font-bold text-green-600">${paidThisMonth.toLocaleString()}</p>
              <p className="text-xs text-slate-500 mt-2">
                {invoices.filter((inv) => inv.status === "paid" || inv.paymentDate).length} payment
                {invoices.filter((inv) => inv.status === "paid" || inv.paymentDate).length !== 1 ? "s" : ""} received
              </p>
            </div>
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <p className="text-slate-600 mb-1">Total Invoices</p>
              <p className="text-2xl font-bold text-slate-900">{invoices.length}</p>
              <p className="text-xs text-slate-500 mt-2">All time</p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
