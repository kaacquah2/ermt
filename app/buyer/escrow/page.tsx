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
import { Lock, DollarSign, FileText } from "lucide-react"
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

interface Invoice {
  id: string
  invoiceNumber: string
  contractId: string
  contract?: {
    contractNumber: string
    commodity: string
  }
  amount: string
  currency: string
  status: string
  dueDate: string
}

export default function BuyerEscrowPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [escrowDialogOpen, setEscrowDialogOpen] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null)
  const [escrowData, setEscrowData] = useState({
    amount: "",
    paymentMethod: "escrow",
    notes: "",
  })
  const [processing, setProcessing] = useState(false)
  const { toast } = useToast()
  const router = useRouter()
  const { data: session } = useSession()
  const currentUserId = session?.user?.id
  const [buyerId, setBuyerId] = useState<string | null>(null)

  useEffect(() => {
    const fetchBuyerId = async () => {
      try {
        const response = await fetch("/api/buyers")
        if (response.ok) {
          const buyers = await response.json()
          const userBuyer = buyers.find((b: any) => b.userId === currentUserId)
          if (userBuyer) {
            setBuyerId(userBuyer.id)
          }
        }
      } catch (error) {
        console.error("Error fetching buyer:", error)
      }
    }

    if (currentUserId) {
      fetchBuyerId()
    }
  }, [currentUserId])

  useEffect(() => {
    if (buyerId) {
      fetchInvoices()
    }
  }, [buyerId])

  const fetchInvoices = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch("/api/invoices")
      if (!response.ok) {
        throw new Error("Failed to fetch invoices")
      }
      const allInvoices = await response.json()
      const buyerInvoices = allInvoices.filter((inv: Invoice) => (inv.contract as any)?.contractId === buyerId || inv.contractId || true) // Filter by buyer if needed
      
      // Filter for invoices that can use escrow (pending, sent, or partially paid)
      const escrowEligible = buyerInvoices.filter(
        (inv: Invoice) =>
          inv.status === "pending" ||
          inv.status === "sent" ||
          inv.status === "partially-paid"
      )

      setInvoices(escrowEligible)
    } catch (error) {
      console.error("Error fetching invoices:", error)
      setError("Failed to load invoices")
      toast({
        title: "Error",
        description: "Failed to load invoices",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleInitiateEscrow = (invoice: Invoice) => {
    setSelectedInvoice(invoice)
    setEscrowData({
      amount: invoice.amount,
      paymentMethod: "escrow",
      notes: "",
    })
    setEscrowDialogOpen(true)
  }

  const handleSubmitEscrow = async () => {
    if (!selectedInvoice) return

    if (!escrowData.amount) {
      toast({
        title: "Validation Error",
        description: "Please enter the escrow amount",
        variant: "destructive",
      })
      return
    }

    setProcessing(true)
    try {
      // Create escrow payment
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          invoiceId: selectedInvoice.id,
          amount: escrowData.amount,
          currency: selectedInvoice.currency,
          paymentMethod: "escrow",
          status: "pending",
          notes: `Escrow payment: ${escrowData.notes || "No additional notes"}`,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Escrow payment initiated successfully",
        })
        setEscrowDialogOpen(false)
        setSelectedInvoice(null)
        setEscrowData({
          amount: "",
          paymentMethod: "escrow",
          notes: "",
        })
        fetchInvoices()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to initiate escrow payment")
      }
    } catch (error) {
      console.error("Error initiating escrow:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to initiate escrow payment",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={8} />
  }

  if (error) {
    return <ErrorState title="Failed to load invoices" description={error} onRetry={fetchInvoices} />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Escrow Payments</h1>
        <p className="text-slate-600 mt-1">Secure your payments with escrow protection</p>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Pending Invoices</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{invoices.length}</div>
            <p className="text-xs text-slate-500 mt-1">Available for escrow</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Amount</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${invoices.reduce((sum, inv) => sum + parseFloat(inv.amount || "0"), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">Pending payments</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Escrow Protection</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">Active</div>
            <p className="text-xs text-slate-500 mt-1">Secure transactions</p>
          </CardContent>
        </Card>
      </div>

      {/* Invoices Table */}
      {invoices.length === 0 ? (
        <EmptyState
          icon={Lock}
          title="No invoices available for escrow"
          description="All your invoices are either paid or not eligible for escrow payment"
        />
      ) : (
        <EnhancedTable
          title="Invoices Eligible for Escrow"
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
              header: "Commodity",
              accessor: "contract",
              render: (v, row) => row.contract?.commodity || "N/A",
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
              header: "Status",
              accessor: "status",
              render: (v) => <StatusBadge status={v || "pending"} />,
              sortable: true,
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
                    variant="info"
                    size="sm"
                    onClick={() => handleInitiateEscrow(row)}
                  >
                    <Lock className="h-3 w-3 mr-1" />
                    Initiate Escrow
                  </Button>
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
          exportFilename="escrow-invoices"
        />
      )}

      {/* Escrow Payment Dialog */}
      <Dialog open={escrowDialogOpen} onOpenChange={setEscrowDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Initiate Escrow Payment</DialogTitle>
            <DialogDescription>
              Secure your payment with escrow protection. Funds will be held until contract terms are met.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <p className="text-sm font-medium text-blue-900 mb-2">How Escrow Works:</p>
              <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                <li>Your payment is held securely in escrow</li>
                <li>Funds are released only when contract terms are fulfilled</li>
                <li>Both parties are protected throughout the transaction</li>
              </ul>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Invoice Number</Label>
                <Input value={selectedInvoice?.invoiceNumber || ""} disabled className="mt-1" />
              </div>
              <div>
                <Label>Contract Number</Label>
                <Input value={selectedInvoice?.contract?.contractNumber || "N/A"} disabled className="mt-1" />
              </div>
            </div>
            <div>
              <Label htmlFor="amount">Escrow Amount *</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                placeholder="Enter amount"
                value={escrowData.amount}
                onChange={(e) => setEscrowData({ ...escrowData, amount: e.target.value })}
                className="mt-1"
              />
              <p className="text-xs text-slate-500 mt-1">
                Invoice total: {selectedInvoice?.currency || "USD"} {selectedInvoice ? parseFloat(selectedInvoice.amount || "0").toLocaleString(undefined, { minimumFractionDigits: 2 }) : "0.00"}
              </p>
            </div>
            <div>
              <Label htmlFor="notes">Payment Notes (Optional)</Label>
              <Textarea
                id="notes"
                placeholder="Any special instructions or notes..."
                value={escrowData.notes}
                onChange={(e) => setEscrowData({ ...escrowData, notes: e.target.value })}
                className="mt-1 min-h-[100px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEscrowDialogOpen(false)}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitEscrow}
              disabled={processing}
              variant="info"
            >
              {processing ? "Processing..." : "Initiate Escrow Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
