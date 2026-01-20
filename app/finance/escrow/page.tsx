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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Lock, DollarSign, CheckCircle2, Clock } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"

interface EscrowPayment {
  id: string
  paymentNumber: string
  invoiceId: string
  invoice?: {
    invoiceNumber: string
    contractId: string
    contract?: {
      contractNumber: string
      commodity: string
    }
  }
  amount: string
  currency: string
  status: string
  paymentMethod: string
  paymentDate?: string | null
  transactionId?: string | null
  bankReference?: string | null
  notes?: string | null
  createdAt: string
}

export default function EscrowPaymentsPage() {
  const [payments, setPayments] = useState<EscrowPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [milestoneDialogOpen, setMilestoneDialogOpen] = useState(false)
  const [selectedPayment, setSelectedPayment] = useState<EscrowPayment | null>(null)
  const [milestoneData, setMilestoneData] = useState({
    milestone: "",
    notes: "",
  })
  const [processing, setProcessing] = useState(false)
  const { toast } = useToast()
  const router = useRouter()

  useEffect(() => {
    fetchEscrowPayments()
  }, [])

  const fetchEscrowPayments = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch("/api/payments")
      if (!response.ok) {
        throw new Error("Failed to fetch payments")
      }
      const allPayments = await response.json()
      
      // Filter for escrow payments
      const escrowPayments = allPayments.filter(
        (p: EscrowPayment) => p.paymentMethod === "escrow" || p.paymentMethod?.toLowerCase().includes("escrow")
      )

      // Fetch invoice details for each payment
      const enrichedPayments = await Promise.all(
        escrowPayments.map(async (payment: EscrowPayment) => {
          try {
            const invoiceResponse = await fetch(`/api/invoices/${payment.invoiceId}`)
            if (invoiceResponse.ok) {
              const invoice = await invoiceResponse.json()
              payment.invoice = invoice
              
              // Fetch contract details if available
              if (invoice.contractId) {
                try {
                  const contractResponse = await fetch(`/api/contracts/${invoice.contractId}`)
                  if (contractResponse.ok) {
                    const contract = await contractResponse.json()
                    if (payment.invoice) {
                      payment.invoice.contract = contract
                    }
                  }
                } catch (e) {
                  // Contract fetch failed, continue without it
                }
              }
            }
          } catch (e) {
            // Invoice fetch failed, continue without it
          }
          return payment
        })
      )

      setPayments(enrichedPayments)
    } catch (error) {
      console.error("Error fetching escrow payments:", error)
      setError("Failed to load escrow payments")
      toast({
        title: "Error",
        description: "Failed to load escrow payments",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmMilestone = (payment: EscrowPayment) => {
    setSelectedPayment(payment)
    setMilestoneData({
      milestone: "",
      notes: "",
    })
    setMilestoneDialogOpen(true)
  }

  const handleSubmitMilestone = async () => {
    if (!selectedPayment || !milestoneData.milestone) {
      toast({
        title: "Validation Error",
        description: "Please select a milestone",
        variant: "destructive",
      })
      return
    }

    setProcessing(true)
    try {
      // Update payment with milestone confirmation
      const response = await fetch(`/api/payments/${selectedPayment.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          notes: `${selectedPayment.notes || ""}\n\n--- Milestone Confirmed ---\nMilestone: ${milestoneData.milestone}\nConfirmed at: ${new Date().toISOString()}\nNotes: ${milestoneData.notes || "None"}`.trim(),
          status: milestoneData.milestone === "delivery-complete" ? "completed" : selectedPayment.status,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Milestone confirmed successfully",
        })
        setMilestoneDialogOpen(false)
        setSelectedPayment(null)
        setMilestoneData({
          milestone: "",
          notes: "",
        })
        fetchEscrowPayments()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to confirm milestone")
      }
    } catch (error) {
      console.error("Error confirming milestone:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to confirm milestone",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  // Calculate statistics
  const totalEscrow = payments.reduce((sum, p) => sum + parseFloat(p.amount || "0"), 0)
  const pendingEscrow = payments
    .filter((p) => p.status === "pending" || p.status === "processing")
    .reduce((sum, p) => sum + parseFloat(p.amount || "0"), 0)
  const completedEscrow = payments
    .filter((p) => p.status === "completed")
    .reduce((sum, p) => sum + parseFloat(p.amount || "0"), 0)

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={8} />
  }

  if (error) {
    return <ErrorState title="Failed to load escrow payments" description={error} onRetry={fetchEscrowPayments} />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Escrow Payment Tracking</h1>
        <p className="text-slate-600 mt-1">Monitor and manage escrow payments</p>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Escrow</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalEscrow.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <p className="text-xs text-slate-500 mt-1">All escrow payments</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              ${pendingEscrow.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">Awaiting release</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              ${completedEscrow.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-slate-500 mt-1">Released</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Active Escrows</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{payments.length}</div>
            <p className="text-xs text-slate-500 mt-1">Total transactions</p>
          </CardContent>
        </Card>
      </div>

      {/* Escrow Payments Table */}
      {payments.length === 0 ? (
        <EmptyState
          icon={Lock}
          title="No escrow payments"
          description="Escrow payments will appear here when buyers initiate escrow payments"
        />
      ) : (
        <EnhancedTable
          title="Escrow Payments"
          columns={[
            {
              header: "Payment #",
              accessor: "paymentNumber",
              sortable: true,
            },
            {
              header: "Invoice #",
              accessor: "invoice",
              render: (v, row) => row.invoice?.invoiceNumber || "N/A",
              sortable: true,
            },
            {
              header: "Contract #",
              accessor: "invoice",
              render: (v, row) => row.invoice?.contract?.contractNumber || "N/A",
              sortable: true,
            },
            {
              header: "Commodity",
              accessor: "invoice",
              render: (v, row) => row.invoice?.contract?.commodity || "N/A",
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
              filterable: true,
              filterType: "select",
              filterOptions: [
                { label: "Pending", value: "pending" },
                { label: "Processing", value: "processing" },
                { label: "Completed", value: "completed" },
                { label: "Failed", value: "failed" },
              ],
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
            {
              header: "Actions",
              accessor: "id",
              render: (v, row) => (
                <div className="flex gap-2">
                  {(row.status === "pending" || row.status === "processing") && (
                    <Button
                      variant="success"
                      size="sm"
                      onClick={() => handleConfirmMilestone(row)}
                    >
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Confirm Milestone
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/finance/payments`)}
                  >
                    View Details
                  </Button>
                </div>
              ),
              sortable: false,
            },
          ]}
          data={payments}
          searchable={true}
          searchPlaceholder="Search escrow payments..."
          pagination={true}
          pageSize={10}
          exportFilename="escrow-payments"
        />
      )}

      {/* Milestone Confirmation Dialog */}
      <Dialog open={milestoneDialogOpen} onOpenChange={setMilestoneDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Payment Milestone</DialogTitle>
            <DialogDescription>
              Confirm that a milestone has been reached to release escrow funds
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-slate-50 p-4 rounded-lg">
              <p className="text-sm font-medium mb-2">Payment Details:</p>
              <p className="text-sm text-slate-600">Payment: {selectedPayment?.paymentNumber}</p>
              <p className="text-sm text-slate-600">Amount: {selectedPayment?.currency} {selectedPayment ? parseFloat(selectedPayment.amount || "0").toLocaleString(undefined, { minimumFractionDigits: 2 }) : "0.00"}</p>
              {selectedPayment?.invoice?.contract?.contractNumber && (
                <p className="text-sm text-slate-600">Contract: {selectedPayment.invoice.contract.contractNumber}</p>
              )}
            </div>
            <div>
              <Label htmlFor="milestone">Milestone *</Label>
              <select
                id="milestone"
                value={milestoneData.milestone}
                onChange={(e) => setMilestoneData({ ...milestoneData, milestone: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-lg"
              >
                <option value="">Select milestone</option>
                <option value="contract-signed">Contract Signed</option>
                <option value="shipment-dispatched">Shipment Dispatched</option>
                <option value="goods-received">Goods Received</option>
                <option value="quality-verified">Quality Verified</option>
                <option value="delivery-complete">Delivery Complete</option>
              </select>
            </div>
            <div>
              <Label htmlFor="milestone-notes">Notes</Label>
              <Textarea
                id="milestone-notes"
                placeholder="Additional notes about this milestone..."
                value={milestoneData.notes}
                onChange={(e) => setMilestoneData({ ...milestoneData, notes: e.target.value })}
                className="mt-1 min-h-[100px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setMilestoneDialogOpen(false)}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitMilestone}
              disabled={processing || !milestoneData.milestone}
              variant="success"
            >
              {processing ? "Confirming..." : "Confirm Milestone"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
