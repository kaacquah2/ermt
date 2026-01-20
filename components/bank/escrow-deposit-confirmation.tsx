"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { CheckCircle2, Clock, DollarSign, FileText } from "lucide-react"
import { StatusBadge } from "@/components/status-badge"

interface EscrowDeposit {
  paymentId: string
  paymentNumber: string
  invoiceId: string
  invoiceNumber: string
  contractId: string
  contractNumber: string
  commodity: string
  amount: string
  currency: string
  status: string
  paymentMethod: string
  transactionId: string | null
  bankReference: string | null
  paymentDate: string | null
  notes: string | null
  createdAt: string
}

interface EscrowDepositConfirmationProps {
  deposits: EscrowDeposit[]
  summary: {
    total: number
    pending: number
    confirmed: number
    released: number
    totalAmount: number
    pendingAmount: number
  }
}

export function EscrowDepositConfirmation({ deposits, summary }: EscrowDepositConfirmationProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [confirmationDialogOpen, setConfirmationDialogOpen] = useState(false)
  const [selectedDeposit, setSelectedDeposit] = useState<EscrowDeposit | null>(null)
  const [confirmationData, setConfirmationData] = useState({
    transactionId: "",
    bankReference: "",
    confirmationDate: new Date().toISOString().split('T')[0],
    notes: "",
  })
  const [loading, setLoading] = useState(false)

  const openConfirmationDialog = (deposit: EscrowDeposit) => {
    setSelectedDeposit(deposit)
    setConfirmationData({
      transactionId: deposit.transactionId || "",
      bankReference: deposit.bankReference || "",
      confirmationDate: deposit.paymentDate 
        ? new Date(deposit.paymentDate).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0],
      notes: deposit.notes || "",
    })
    setConfirmationDialogOpen(true)
  }

  const handleConfirmation = async () => {
    if (!selectedDeposit) return

    if (!confirmationData.transactionId || !confirmationData.bankReference) {
      toast({
        title: "Error",
        description: "Transaction ID and Bank Reference are required",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/bank/escrow-deposits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: selectedDeposit.paymentId,
          transactionId: confirmationData.transactionId,
          bankReference: confirmationData.bankReference,
          confirmationDate: confirmationData.confirmationDate,
          notes: confirmationData.notes || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Escrow deposit confirmed successfully",
        })
        setConfirmationDialogOpen(false)
        window.location.reload()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to confirm deposit")
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to confirm escrow deposit",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const pendingDeposits = deposits.filter(d => d.status === 'pending')

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Escrow Deposit Confirmation
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Summary */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
              <p className="text-sm text-amber-600 dark:text-amber-400 mb-1">Pending</p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{summary.pending}</p>
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                ${summary.pendingAmount.toLocaleString()}
              </p>
            </div>
            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-sm text-blue-600 dark:text-blue-400 mb-1">Confirmed</p>
              <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{summary.confirmed}</p>
            </div>
            <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
              <p className="text-sm text-green-600 dark:text-green-400 mb-1">Released</p>
              <p className="text-2xl font-bold text-green-700 dark:text-green-300">{summary.released}</p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total</p>
              <p className="text-2xl font-bold">{summary.total}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                ${summary.totalAmount.toLocaleString()}
              </p>
            </div>
          </div>

          {/* Deposits Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Payment #</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead>Contract</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Transaction ID</TableHead>
                <TableHead>Bank Reference</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingDeposits.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-slate-500">
                    No pending escrow deposits requiring confirmation
                  </TableCell>
                </TableRow>
              ) : (
                pendingDeposits.map((deposit) => (
                  <TableRow key={deposit.paymentId} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                    <TableCell className="font-medium">{deposit.paymentNumber}</TableCell>
                    <TableCell>
                      <Button
                        variant="link"
                        className="p-0 h-auto"
                        onClick={() => router.push(`/invoices/${deposit.invoiceId}`)}
                      >
                        {deposit.invoiceNumber}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="link"
                        className="p-0 h-auto"
                        onClick={() => router.push(`/contracts/${deposit.contractId}`)}
                      >
                        {deposit.contractNumber}
                      </Button>
                    </TableCell>
                    <TableCell>
                      {deposit.currency} {Number(deposit.amount).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </TableCell>
                    <TableCell>
                      {deposit.transactionId ? (
                        <span className="font-mono text-sm">{deposit.transactionId}</span>
                      ) : (
                        <span className="text-slate-400">Not set</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {deposit.bankReference ? (
                        <span className="font-mono text-sm">{deposit.bankReference}</span>
                      ) : (
                        <span className="text-slate-400">Not set</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={deposit.status} />
                    </TableCell>
                    <TableCell>
                      {new Date(deposit.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => openConfirmationDialog(deposit)}
                      >
                        <CheckCircle2 className="h-4 w-4 mr-1" />
                        Confirm
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      <Dialog open={confirmationDialogOpen} onOpenChange={setConfirmationDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Confirm Escrow Deposit</DialogTitle>
            <DialogDescription>
              {selectedDeposit && (
                <>Payment: {selectedDeposit.paymentNumber} • {selectedDeposit.commodity}</>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedDeposit && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-md">
                <h4 className="font-semibold mb-2">Deposit Details</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Amount:</span>
                    <span className="ml-2 font-medium">
                      {selectedDeposit.currency} {Number(selectedDeposit.amount).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Invoice:</span>
                    <span className="ml-2 font-medium">{selectedDeposit.invoiceNumber}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Contract:</span>
                    <span className="ml-2 font-medium">{selectedDeposit.contractNumber}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Commodity:</span>
                    <span className="ml-2 font-medium">{selectedDeposit.commodity}</span>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="transactionId">Transaction ID *</Label>
                <Input
                  id="transactionId"
                  value={confirmationData.transactionId}
                  onChange={(e) => setConfirmationData({ ...confirmationData, transactionId: e.target.value })}
                  placeholder="Enter transaction ID from payment gateway"
                  className="mt-1"
                  required
                />
                <p className="text-sm text-slate-500 mt-1">
                  The transaction ID from your payment processing system
                </p>
              </div>

              <div>
                <Label htmlFor="bankReference">Bank Reference *</Label>
                <Input
                  id="bankReference"
                  value={confirmationData.bankReference}
                  onChange={(e) => setConfirmationData({ ...confirmationData, bankReference: e.target.value })}
                  placeholder="Enter bank reference number"
                  className="mt-1"
                  required
                />
                <p className="text-sm text-slate-500 mt-1">
                  Your internal bank reference for this transaction
                </p>
              </div>

              <div>
                <Label htmlFor="confirmationDate">Confirmation Date *</Label>
                <Input
                  id="confirmationDate"
                  type="date"
                  value={confirmationData.confirmationDate}
                  onChange={(e) => setConfirmationData({ ...confirmationData, confirmationDate: e.target.value })}
                  className="mt-1"
                  required
                />
              </div>

              <div>
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={confirmationData.notes}
                  onChange={(e) => setConfirmationData({ ...confirmationData, notes: e.target.value })}
                  placeholder="Add any additional notes about this confirmation..."
                  className="mt-1"
                  rows={3}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmationDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirmation}
              disabled={loading || !confirmationData.transactionId || !confirmationData.bankReference}
            >
              {loading ? "Confirming..." : "Confirm Deposit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
