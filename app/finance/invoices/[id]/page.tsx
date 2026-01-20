"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { StatusBadge } from "@/components/status-badge"
import { Breadcrumb } from "@/components/breadcrumb"
import { MarkPaidDialog } from "@/components/mark-paid-dialog"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DownloadPDFButton, PrintButton } from "@/components/action-buttons"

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
  paymentMethod?: string | null
  exchangeRate?: string | null
  notes?: string | null
  createdAt: string
  updatedAt: string
}

interface Payment {
  id: string
  paymentNumber: string
  amount: string
  currency: string
  status: string
  paymentMethod: string
  paymentDate?: string | null
  transactionId?: string | null
  bankReference?: string | null
}

export default function InvoiceDetailPage() {
  const params = useParams()
  const router = useRouter()
  const invoiceId = params.id as string
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [markPaidDialogOpen, setMarkPaidDialogOpen] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    const fetchInvoice = async () => {
      try {
        setLoading(true)
        const [invoiceResponse, paymentsResponse] = await Promise.all([
          fetch(`/api/invoices/${invoiceId}`),
          fetch(`/api/payments/invoice/${invoiceId}`),
        ])

        if (invoiceResponse.ok) {
          const invoiceData = await invoiceResponse.json()
          setInvoice(invoiceData)
        } else {
          toast({
            title: "Error",
            description: "Failed to load invoice",
            variant: "destructive",
          })
        }

        if (paymentsResponse.ok) {
          const paymentsData = await paymentsResponse.json()
          setPayments(paymentsData)
        }
      } catch (error) {
        console.error("Error fetching invoice:", error)
        toast({
          title: "Error",
          description: "Failed to load invoice",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    if (invoiceId) {
      fetchInvoice()
    }
  }, [invoiceId, toast])

  const handleSend = async () => {
    try {
      const response = await fetch(`/api/invoices/${invoiceId}/send`, {
        method: "POST",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Invoice sent successfully",
        })
        router.refresh()
      } else {
        toast({
          title: "Error",
          description: "Failed to send invoice",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error sending invoice:", error)
      toast({
        title: "Error",
        description: "Failed to send invoice",
        variant: "destructive",
      })
    }
  }

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this invoice?")) return

    try {
      const response = await fetch(`/api/invoices/${invoiceId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Invoice deleted successfully",
        })
        router.push("/finance/invoices")
      } else {
        toast({
          title: "Error",
          description: "Failed to delete invoice",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error deleting invoice:", error)
      toast({
        title: "Error",
        description: "Failed to delete invoice",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="p-6 text-center text-slate-600">Loading invoice...</div>
      </div>
    )
  }

  if (!invoice) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">Invoice not found</p>
          <Button onClick={() => router.push("/finance/invoices")}>
            Back to Invoices
          </Button>
        </div>
      </div>
    )
  }

  const totalAmount = Number(invoice.amount)
  const paidAmount = Number(invoice.paidAmount || 0)
  const outstandingAmount = totalAmount - paidAmount

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Finance", href: "/finance/invoices" },
          { label: "Invoices", href: "/finance/invoices" },
          { label: invoice.invoiceNumber },
        ]}
      />

      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">{invoice.invoiceNumber}</h1>
          <p className="text-slate-600 mt-1">Invoice Details</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {invoice.status === "draft" && (
            <Button onClick={handleSend}>Send Invoice</Button>
          )}
          {(invoice.status === "sent" || invoice.status === "partially-paid") && (
            <Button
              onClick={() => router.push(`/finance/payments/new?invoiceId=${invoiceId}`)}
            >
              Record Payment
            </Button>
          )}
          {invoice.status !== "paid" && invoice.status !== "cancelled" && (
            <Button onClick={() => setMarkPaidDialogOpen(true)}>Mark as Paid</Button>
          )}
          <Button onClick={() => router.push(`/finance/invoices/${invoiceId}/edit`)}>
            Edit
          </Button>
          <Button variant="destructive" onClick={handleDelete}>
            Delete
          </Button>
          <DownloadPDFButton entityType="invoice" entityId={invoiceId} />
          <PrintButton entityType="invoice" entityId={invoiceId} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Details */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Invoice Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-600">Status</p>
                  <StatusBadge status={invoice.status} />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Currency</p>
                  <p className="font-medium">{invoice.currency}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Total Amount</p>
                  <p className="font-bold text-lg">
                    {invoice.currency} {totalAmount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Paid Amount</p>
                  <p className="font-medium text-green-600">
                    {invoice.currency} {paidAmount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Outstanding</p>
                  <p className="font-medium text-amber-600">
                    {invoice.currency} {outstandingAmount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Issue Date</p>
                  <p className="font-medium">
                    {new Date(invoice.issueDate).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Due Date</p>
                  <p className="font-medium">
                    {new Date(invoice.dueDate).toLocaleDateString()}
                  </p>
                </div>
                {invoice.paymentDate && (
                  <div>
                    <p className="text-sm text-slate-600">Payment Date</p>
                    <p className="font-medium">
                      {new Date(invoice.paymentDate).toLocaleDateString()}
                    </p>
                  </div>
                )}
                {invoice.paymentMethod && (
                  <div>
                    <p className="text-sm text-slate-600">Payment Method</p>
                    <p className="font-medium">{invoice.paymentMethod}</p>
                  </div>
                )}
                {invoice.exchangeRate && (
                  <div>
                    <p className="text-sm text-slate-600">Exchange Rate</p>
                    <p className="font-medium">{invoice.exchangeRate}</p>
                  </div>
                )}
              </div>
              {invoice.notes && (
                <div className="pt-4 border-t">
                  <p className="text-sm text-slate-600 mb-2">Notes</p>
                  <p className="text-slate-900">{invoice.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Payments */}
          <Card>
            <CardHeader>
              <CardTitle>Payment History</CardTitle>
            </CardHeader>
            <CardContent>
              {payments.length > 0 ? (
                <div className="space-y-4">
                  {payments.map((payment) => (
                    <div key={payment.id} className="border-b pb-4 last:border-0">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium">{payment.paymentNumber}</span>
                        <StatusBadge status={payment.status} />
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-slate-600">Amount</p>
                          <p className="font-medium">
                            {payment.currency} {Number(payment.amount).toLocaleString()}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-600">Method</p>
                          <p className="font-medium">{payment.paymentMethod}</p>
                        </div>
                        {payment.paymentDate && (
                          <div>
                            <p className="text-slate-600">Date</p>
                            <p className="font-medium">
                              {new Date(payment.paymentDate).toLocaleDateString()}
                            </p>
                          </div>
                        )}
                        {payment.transactionId && (
                          <div>
                            <p className="text-slate-600">Transaction ID</p>
                            <p className="font-medium">{payment.transactionId}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No payments recorded yet</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Related</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-slate-600 mb-2">Contract</p>
                <Button
                  variant="link"
                  className="p-0 h-auto"
                  onClick={() => router.push(`/contracts/${invoice.contractId}`)}
                >
                  {invoice.contractId}
                </Button>
              </div>
              <div>
                <p className="text-sm text-slate-600 mb-2">Buyer</p>
                <Button
                  variant="link"
                  className="p-0 h-auto"
                  onClick={() => router.push(`/buyers/${invoice.buyerId}`)}
                >
                  {invoice.buyerId}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>
                <p className="text-slate-600">Created</p>
                <p className="font-medium">
                  {new Date(invoice.createdAt).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-slate-600">Last Updated</p>
                <p className="font-medium">
                  {new Date(invoice.updatedAt).toLocaleString()}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Mark Paid Dialog */}
      {invoice && (
        <MarkPaidDialog
          open={markPaidDialogOpen}
          onOpenChange={setMarkPaidDialogOpen}
          invoiceId={invoiceId}
          invoiceAmount={totalAmount}
          paidAmount={paidAmount}
          currency={invoice.currency}
          onSuccess={() => {
            const fetchData = async () => {
              const [invoiceResponse, paymentsResponse] = await Promise.all([
                fetch(`/api/invoices/${invoiceId}`),
                fetch(`/api/payments/invoice/${invoiceId}`),
              ])
              if (invoiceResponse.ok) {
                const invoiceData = await invoiceResponse.json()
                setInvoice(invoiceData)
              }
              if (paymentsResponse.ok) {
                const paymentsData = await paymentsResponse.json()
                setPayments(paymentsData)
              }
            }
            fetchData()
          }}
        />
      )}
    </div>
  )
}
