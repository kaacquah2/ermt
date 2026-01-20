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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { FileText, Search, Edit, History } from "lucide-react"
import { StatusBadge } from "@/components/status-badge"

interface TransactionReference {
  paymentId: string
  paymentNumber: string
  invoiceId: string
  amount: string
  currency: string
  status: string
  paymentMethod: string
  transactionId: string | null
  bankReference: string | null
  paymentDate: string | null
  createdAt: string
  updatedAt: string
  metadata?: {
    referenceHistory?: Array<{
      type: string
      oldValue: string | null
      newValue: string | null
      updatedBy: string
      updatedAt: string
    }>
  }
}

interface TransactionReferenceManagementProps {
  transactions: TransactionReference[]
  summary: {
    total: number
    byType: {
      transaction: number
      bank: number
      both: number
    }
  }
}

export function TransactionReferenceManagement({ transactions, summary }: TransactionReferenceManagementProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionReference | null>(null)
  const [editData, setEditData] = useState({
    transactionId: "",
    bankReference: "",
    notes: "",
  })
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")

  const openEditDialog = (transaction: TransactionReference) => {
    setSelectedTransaction(transaction)
    setEditData({
      transactionId: transaction.transactionId || "",
      bankReference: transaction.bankReference || "",
      notes: "",
    })
    setEditDialogOpen(true)
  }

  const handleUpdate = async () => {
    if (!selectedTransaction) return

    if (!editData.transactionId && !editData.bankReference) {
      toast({
        title: "Error",
        description: "At least one reference (Transaction ID or Bank Reference) must be provided",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/bank/transaction-references", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: selectedTransaction.paymentId,
          transactionId: editData.transactionId || undefined,
          bankReference: editData.bankReference || undefined,
          notes: editData.notes || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Transaction references updated successfully",
        })
        setEditDialogOpen(false)
        window.location.reload()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to update references")
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update transaction references",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const filteredTransactions = transactions.filter(t => {
    if (!searchTerm) return true
    const search = searchTerm.toLowerCase()
    return (
      t.paymentNumber.toLowerCase().includes(search) ||
      (t.transactionId && t.transactionId.toLowerCase().includes(search)) ||
      (t.bankReference && t.bankReference.toLowerCase().includes(search))
    )
  })

  const transactionsWithBoth = filteredTransactions.filter(t => t.transactionId && t.bankReference)
  const transactionsWithTransactionOnly = filteredTransactions.filter(t => t.transactionId && !t.bankReference)
  const transactionsWithBankOnly = filteredTransactions.filter(t => !t.transactionId && t.bankReference)
  const transactionsWithoutReferences = filteredTransactions.filter(t => !t.transactionId && !t.bankReference)

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Transaction Reference Management
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Summary */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-sm text-blue-600 dark:text-blue-400 mb-1">Transaction ID</p>
              <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{summary.byType.transaction}</p>
            </div>
            <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
              <p className="text-sm text-green-600 dark:text-green-400 mb-1">Bank Reference</p>
              <p className="text-2xl font-bold text-green-700 dark:text-green-300">{summary.byType.bank}</p>
            </div>
            <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
              <p className="text-sm text-purple-600 dark:text-purple-400 mb-1">Both</p>
              <p className="text-2xl font-bold text-purple-700 dark:text-purple-300">{summary.byType.both}</p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total</p>
              <p className="text-2xl font-bold">{summary.total}</p>
            </div>
          </div>

          {/* Search */}
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by payment number, transaction ID, or bank reference..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="all" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="all">All ({filteredTransactions.length})</TabsTrigger>
              <TabsTrigger value="both">Both ({transactionsWithBoth.length})</TabsTrigger>
              <TabsTrigger value="transaction">Transaction ID ({transactionsWithTransactionOnly.length})</TabsTrigger>
              <TabsTrigger value="bank">Bank Ref ({transactionsWithBankOnly.length})</TabsTrigger>
              <TabsTrigger value="missing">Missing ({transactionsWithoutReferences.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="mt-4">
              <TransactionTable
                transactions={filteredTransactions}
                onEdit={openEditDialog}
                onViewInvoice={(id) => router.push(`/invoices/${id}`)}
              />
            </TabsContent>
            <TabsContent value="both" className="mt-4">
              <TransactionTable
                transactions={transactionsWithBoth}
                onEdit={openEditDialog}
                onViewInvoice={(id) => router.push(`/invoices/${id}`)}
              />
            </TabsContent>
            <TabsContent value="transaction" className="mt-4">
              <TransactionTable
                transactions={transactionsWithTransactionOnly}
                onEdit={openEditDialog}
                onViewInvoice={(id) => router.push(`/invoices/${id}`)}
              />
            </TabsContent>
            <TabsContent value="bank" className="mt-4">
              <TransactionTable
                transactions={transactionsWithBankOnly}
                onEdit={openEditDialog}
                onViewInvoice={(id) => router.push(`/invoices/${id}`)}
              />
            </TabsContent>
            <TabsContent value="missing" className="mt-4">
              <TransactionTable
                transactions={transactionsWithoutReferences}
                onEdit={openEditDialog}
                onViewInvoice={(id) => router.push(`/invoices/${id}`)}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Transaction References</DialogTitle>
            <DialogDescription>
              {selectedTransaction && <>Payment: {selectedTransaction.paymentNumber}</>}
            </DialogDescription>
          </DialogHeader>
          {selectedTransaction && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-md">
                <h4 className="font-semibold mb-2">Payment Details</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Amount:</span>
                    <span className="ml-2 font-medium">
                      {selectedTransaction.currency} {Number(selectedTransaction.amount).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Status:</span>
                    <span className="ml-2">
                      <StatusBadge status={selectedTransaction.status} />
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="transactionId">Transaction ID</Label>
                <Input
                  id="transactionId"
                  value={editData.transactionId}
                  onChange={(e) => setEditData({ ...editData, transactionId: e.target.value })}
                  placeholder="Enter transaction ID"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="bankReference">Bank Reference</Label>
                <Input
                  id="bankReference"
                  value={editData.bankReference}
                  onChange={(e) => setEditData({ ...editData, bankReference: e.target.value })}
                  placeholder="Enter bank reference"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={editData.notes}
                  onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                  placeholder="Add notes about this update..."
                  className="mt-1"
                  rows={3}
                />
              </div>

              {selectedTransaction.metadata?.referenceHistory && selectedTransaction.metadata.referenceHistory.length > 0 && (
                <div>
                  <Label className="flex items-center gap-2">
                    <History className="h-4 w-4" />
                    Reference History
                  </Label>
                  <div className="mt-2 space-y-2 max-h-40 overflow-y-auto">
                    {selectedTransaction.metadata.referenceHistory.map((entry, idx) => (
                      <div key={idx} className="p-2 bg-slate-50 dark:bg-slate-800 rounded text-sm">
                        <div className="font-medium">{entry.type === 'transaction' ? 'Transaction ID' : 'Bank Reference'}</div>
                        <div className="text-slate-600 dark:text-slate-400">
                          {entry.oldValue ? `From: ${entry.oldValue}` : 'Added'} → {entry.newValue || 'Removed'}
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          {new Date(entry.updatedAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpdate}
              disabled={loading || (!editData.transactionId && !editData.bankReference)}
            >
              {loading ? "Updating..." : "Update References"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function TransactionTable({
  transactions,
  onEdit,
  onViewInvoice,
}: {
  transactions: TransactionReference[]
  onEdit: (t: TransactionReference) => void
  onViewInvoice: (id: string) => void
}) {
  if (transactions.length === 0) {
    return (
      <div className="text-center py-8 text-slate-500">
        <p>No transactions found</p>
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Payment #</TableHead>
          <TableHead>Invoice</TableHead>
          <TableHead>Amount</TableHead>
          <TableHead>Transaction ID</TableHead>
          <TableHead>Bank Reference</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Updated</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((transaction) => (
          <TableRow key={transaction.paymentId} className="hover:bg-slate-50 dark:hover:bg-slate-800">
            <TableCell className="font-medium">{transaction.paymentNumber}</TableCell>
            <TableCell>
              <Button
                variant="link"
                className="p-0 h-auto"
                onClick={() => onViewInvoice(transaction.invoiceId)}
              >
                View Invoice
              </Button>
            </TableCell>
            <TableCell>
              {transaction.currency} {Number(transaction.amount).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </TableCell>
            <TableCell>
              {transaction.transactionId ? (
                <span className="font-mono text-sm">{transaction.transactionId}</span>
              ) : (
                <span className="text-slate-400">Not set</span>
              )}
            </TableCell>
            <TableCell>
              {transaction.bankReference ? (
                <span className="font-mono text-sm">{transaction.bankReference}</span>
              ) : (
                <span className="text-slate-400">Not set</span>
              )}
            </TableCell>
            <TableCell>
              <StatusBadge status={transaction.status} />
            </TableCell>
            <TableCell>
              {new Date(transaction.updatedAt).toLocaleDateString()}
            </TableCell>
            <TableCell className="text-right">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEdit(transaction)}
              >
                <Edit className="h-4 w-4 mr-1" />
                Edit
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
