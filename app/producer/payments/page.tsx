"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { useSession } from "next-auth/react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DollarSign, FileText, TrendingUp } from "lucide-react"

interface Invoice {
  id: string
  invoiceNumber: string
  contractId: string
  contract?: {
    contractNumber: string
    commodity: string
  }
  buyerId: string
  buyer?: {
    name: string
  }
  amount: string
  currency: string
  paidAmount: string
  status: string
  issueDate: string
  dueDate: string
  paymentDate?: string | null
}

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
}

export default function ProducerPaymentsPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()
  const router = useRouter()
  const { data: session } = useSession()
  const currentUserId = session?.user?.id
  const [producerId, setProducerId] = useState<string | null>(null)

  useEffect(() => {
    const fetchProducerId = async () => {
      try {
        const response = await fetch("/api/producers")
        if (response.ok) {
          const producers = await response.json()
          const userProducer = producers.find((p: any) => p.userId === currentUserId)
          if (userProducer) {
            setProducerId(userProducer.id)
          }
        }
      } catch (error) {
        console.error("Error fetching producer:", error)
      }
    }

    if (currentUserId) {
      fetchProducerId()
    }
  }, [currentUserId])

  useEffect(() => {
    if (producerId) {
      fetchData()
    }
  }, [producerId])

  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)

      // Fetch contracts for this producer
      const contractsResponse = await fetch("/api/contracts?producer=true")
      if (!contractsResponse.ok) {
        throw new Error("Failed to fetch contracts")
      }
      const contracts = await contractsResponse.json()
      const contractIds = contracts.map((c: any) => c.id)

      // Fetch invoices for producer's contracts
      const invoicesResponse = await fetch("/api/invoices")
      if (!invoicesResponse.ok) {
        throw new Error("Failed to fetch invoices")
      }
      const allInvoices = await invoicesResponse.json()
      const producerInvoices = allInvoices.filter((inv: Invoice) =>
        contractIds.includes(inv.contractId)
      )

      // Fetch payments for these invoices
      const paymentsResponse = await fetch("/api/payments")
      if (!paymentsResponse.ok) {
        throw new Error("Failed to fetch payments")
      }
      const allPayments = await paymentsResponse.json()
      const invoiceIds = producerInvoices.map((inv: Invoice) => inv.id)
      const producerPayments = allPayments.filter((p: Payment) =>
        invoiceIds.includes(p.invoiceId)
      )

      setInvoices(producerInvoices)
      setPayments(producerPayments)
    } catch (error) {
      console.error("Error fetching data:", error)
      setError("Failed to load payment information")
      toast({
        title: "Error",
        description: "Failed to load payment information",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  // Calculate statistics
  const totalInvoiced = invoices.reduce(
    (sum, inv) => sum + parseFloat(inv.amount || "0"),
    0
  )
  const totalPaid = invoices.reduce(
    (sum, inv) => sum + parseFloat(inv.paidAmount || "0"),
    0
  )
  const totalOutstanding = totalInvoiced - totalPaid
  const paidInvoices = invoices.filter((inv) => inv.status === "paid").length
  const pendingInvoices = invoices.filter(
    (inv) => inv.status === "pending" || inv.status === "sent"
  ).length

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={8} />
  }

  if (error) {
    return <ErrorState title="Failed to load payments" description={error} onRetry={fetchData} />
  }

  if (!producerId) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-slate-900">Payment Status</h1>
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-slate-600">No producer profile found. Please contact an administrator.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Payment Status</h1>
        <p className="text-slate-600 mt-1">Track your invoices and payments</p>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Invoiced</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalInvoiced.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <p className="text-xs text-slate-500 mt-1">All invoices</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Paid</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              ${totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">Received payments</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Outstanding</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              ${totalOutstanding.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">Pending payment</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Paid Invoices</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{paidInvoices}</div>
            <p className="text-xs text-slate-500 mt-1">of {invoices.length} total</p>
          </CardContent>
        </Card>
      </div>

      {/* Invoices Table */}
      {invoices.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No invoices"
          description="You don't have any invoices yet"
        />
      ) : (
        <EnhancedTable
          title="Invoices & Payments"
          columns={[
            {
              header: "Invoice #",
              accessor: "invoiceNumber",
              sortable: true,
            },
            {
              header: "Contract #",
              accessor: "contract",
              render: (v, row) => row.contract?.contractNumber || "N/A",
              sortable: true,
            },
            {
              header: "Buyer",
              accessor: "buyer",
              render: (v, row) => row.buyer?.name || "N/A",
              sortable: true,
            },
            {
              header: "Amount",
              accessor: "amount",
              render: (v, row) =>
                `${row.currency || "USD"} ${parseFloat(v || "0").toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
              sortable: true,
            },
            {
              header: "Paid",
              accessor: "paidAmount",
              render: (v, row) =>
                `${row.currency || "USD"} ${parseFloat(v || "0").toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
              sortable: true,
            },
            {
              header: "Outstanding",
              accessor: "amount",
              render: (v, row) => {
                const amount = parseFloat(v || "0")
                const paid = parseFloat(row.paidAmount || "0")
                const outstanding = amount - paid
                return `${row.currency || "USD"} ${outstanding.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
              },
              sortable: true,
            },
            {
              header: "Status",
              accessor: "status",
              render: (v) => <StatusBadge status={v || "pending"} />,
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
              ],
            },
            {
              header: "Due Date",
              accessor: "dueDate",
              render: (v) => (v ? new Date(v).toLocaleDateString() : "N/A"),
              sortable: true,
            },
            {
              header: "Actions",
              accessor: "id",
              render: (v, row) => (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/finance/invoices/${v}`)}
                  >
                    View
                  </Button>
                </div>
              ),
              sortable: false,
            },
          ]}
          data={invoices}
          searchable={true}
          searchPlaceholder="Search invoices..."
          pagination={true}
          pageSize={10}
          exportFilename="producer-payments"
        />
      )}

      {/* Recent Payments */}
      {payments.length > 0 && (
        <div className="mt-6">
          <EnhancedTable
            title="Recent Payments"
            columns={[
              {
                header: "Payment #",
                accessor: "paymentNumber",
                sortable: true,
              },
              {
                header: "Amount",
                accessor: "amount",
                render: (v, row) =>
                  `${row.currency || "USD"} ${parseFloat(v || "0").toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                sortable: true,
              },
              {
                header: "Method",
                accessor: "paymentMethod",
                sortable: true,
              },
              {
                header: "Status",
                accessor: "status",
                render: (v) => <StatusBadge status={v || "pending"} />,
                sortable: true,
              },
              {
                header: "Date",
                accessor: "paymentDate",
                render: (v) => (v ? new Date(v).toLocaleDateString() : "N/A"),
                sortable: true,
              },
              {
                header: "Transaction ID",
                accessor: "transactionId",
                render: (v) => v || "N/A",
              },
            ]}
            data={payments}
            searchable={true}
            searchPlaceholder="Search payments..."
            pagination={true}
            pageSize={10}
          />
        </div>
      )}
    </div>
  )
}
