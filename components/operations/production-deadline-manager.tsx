"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar, AlertCircle, Clock, CheckCircle2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { StatusBadge } from "@/components/status-badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { useState } from "react"
import { useToast } from "@/hooks/use-toast"

interface ContractDeadline {
  contractId: string
  contractNumber: string
  commodity: string
  quantity: number
  unit: string
  producerName: string | null
  shipDate: string | null
  deliveryDate: string | null
  status: string
  daysUntilShip: number | null
  isOverdue: boolean
  isApproaching: boolean
}

interface ProductionDeadlineManagerProps {
  contracts: ContractDeadline[]
}

export function ProductionDeadlineManager({ contracts }: ProductionDeadlineManagerProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [deadlineDialogOpen, setDeadlineDialogOpen] = useState(false)
  const [selectedContract, setSelectedContract] = useState<ContractDeadline | null>(null)
  const [newShipDate, setNewShipDate] = useState("")
  const [newDeliveryDate, setNewDeliveryDate] = useState("")
  const [loading, setLoading] = useState(false)

  // Sort contracts by deadline urgency
  const sortedContracts = [...contracts].sort((a, b) => {
    if (a.isOverdue && !b.isOverdue) return -1
    if (!a.isOverdue && b.isOverdue) return 1
    if (a.isApproaching && !b.isApproaching) return -1
    if (!a.isApproaching && b.isApproaching) return 1
    if (a.daysUntilShip !== null && b.daysUntilShip !== null) {
      return a.daysUntilShip - b.daysUntilShip
    }
    return 0
  })

  const openDeadlineDialog = (contract: ContractDeadline) => {
    setSelectedContract(contract)
    setNewShipDate(contract.shipDate ? new Date(contract.shipDate).toISOString().split('T')[0] : "")
    setNewDeliveryDate(contract.deliveryDate ? new Date(contract.deliveryDate).toISOString().split('T')[0] : "")
    setDeadlineDialogOpen(true)
  }

  const handleUpdateDeadline = async () => {
    if (!selectedContract) return

    setLoading(true)
    try {
      const response = await fetch(`/api/contracts/${selectedContract.contractId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shipDate: newShipDate || null,
          deliveryDate: newDeliveryDate || null,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Deadline updated successfully",
        })
        setDeadlineDialogOpen(false)
        router.refresh()
      } else {
        throw new Error("Failed to update deadline")
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update deadline",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const formatDaysUntilShip = (days: number | null) => {
    if (days === null) return 'Not set'
    if (days < 0) return `${Math.abs(days)} days overdue`
    if (days === 0) return 'Today'
    if (days === 1) return 'Tomorrow'
    return `${days} days`
  }

  const overdueCount = contracts.filter(c => c.isOverdue).length
  const approachingCount = contracts.filter(c => c.isApproaching && !c.isOverdue).length

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Production Deadline Management
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Summary */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
              <p className="text-sm text-red-600 dark:text-red-400 mb-1">Overdue</p>
              <p className="text-2xl font-bold text-red-700 dark:text-red-300">{overdueCount}</p>
            </div>
            <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
              <p className="text-sm text-amber-600 dark:text-amber-400 mb-1">Approaching</p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{approachingCount}</p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total</p>
              <p className="text-2xl font-bold">{contracts.length}</p>
            </div>
          </div>

          {/* Contracts Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contract #</TableHead>
                <TableHead>Commodity</TableHead>
                <TableHead>Producer</TableHead>
                <TableHead>Ship Date</TableHead>
                <TableHead>Delivery Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedContracts.map((contract) => (
                <TableRow 
                  key={contract.contractId}
                  className={`hover:bg-slate-50 dark:hover:bg-slate-800 ${
                    contract.isOverdue ? 'bg-red-50/50 dark:bg-red-900/10' : 
                    contract.isApproaching ? 'bg-amber-50/50 dark:bg-amber-900/10' : ''
                  }`}
                >
                  <TableCell className="font-medium">{contract.contractNumber}</TableCell>
                  <TableCell>
                    {contract.commodity} ({contract.quantity} {contract.unit})
                  </TableCell>
                  <TableCell>{contract.producerName || 'Unassigned'}</TableCell>
                  <TableCell>
                    {contract.shipDate 
                      ? new Date(contract.shipDate).toLocaleDateString()
                      : <span className="text-slate-400">Not set</span>
                    }
                  </TableCell>
                  <TableCell>
                    {contract.deliveryDate 
                      ? new Date(contract.deliveryDate).toLocaleDateString()
                      : <span className="text-slate-400">Not set</span>
                    }
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={contract.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {contract.isOverdue && <AlertCircle className="h-4 w-4 text-red-600" />}
                      {contract.isApproaching && !contract.isOverdue && <Clock className="h-4 w-4 text-amber-600" />}
                      <span className={
                        contract.isOverdue ? 'text-red-600 font-semibold' : 
                        contract.isApproaching ? 'text-amber-600' : ''
                      }>
                        {formatDaysUntilShip(contract.daysUntilShip)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openDeadlineDialog(contract)}
                    >
                      <Calendar className="h-4 w-4 mr-1" />
                      Set Deadline
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button 
            variant="outline" 
            className="w-full mt-4"
            onClick={() => router.push('/contracts')}
          >
            View All Contracts
          </Button>
        </CardContent>
      </Card>

      <Dialog open={deadlineDialogOpen} onOpenChange={setDeadlineDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Production Deadlines</DialogTitle>
            <DialogDescription>
              Update ship and delivery dates for {selectedContract?.contractNumber}
            </DialogDescription>
          </DialogHeader>
          {selectedContract && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="shipDate">Ship Date</Label>
                <Input
                  id="shipDate"
                  type="date"
                  value={newShipDate}
                  onChange={(e) => setNewShipDate(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="deliveryDate">Delivery Date</Label>
                <Input
                  id="deliveryDate"
                  type="date"
                  value={newDeliveryDate}
                  onChange={(e) => setNewDeliveryDate(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeadlineDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateDeadline} disabled={loading}>
              {loading ? "Updating..." : "Update Deadlines"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
