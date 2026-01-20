"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { FileText, Users, CheckCircle2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

interface Producer {
  id: string
  name: string
  commodity: string
  capacity: number
  availableCapacity: number
  utilization: number
  location: string | null
}

interface Contract {
  id: string
  contractNumber: string
  commodity: string
  quantity: number
  unit: string
  totalValue: number
  status: string
  producerId: string | null
  producerName: string | null
}

interface ContractAssignmentPanelProps {
  contracts: Contract[]
  producers: Producer[]
}

export function ContractAssignmentPanel({ contracts, producers }: ContractAssignmentPanelProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null)
  const [selectedProducer, setSelectedProducer] = useState<string>("")
  const [assignmentDialogOpen, setAssignmentDialogOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  // Filter unassigned contracts or contracts that need reassignment
  const unassignedContracts = contracts.filter(
    c => !c.producerId || c.status === 'draft' || c.status === 'pending'
  )

  // Filter producers that match the selected contract's commodity
  const availableProducers = selectedContract
    ? producers.filter(
        p => 
          p.commodity === selectedContract.commodity && 
          p.availableCapacity >= selectedContract.quantity
      )
    : []

  const handleAssign = async () => {
    if (!selectedContract || !selectedProducer) {
      toast({
        title: "Error",
        description: "Please select both a contract and a producer",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`/api/contracts/${selectedContract.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          producerId: selectedProducer,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Producer assigned to contract successfully",
        })
        setAssignmentDialogOpen(false)
        setSelectedContract(null)
        setSelectedProducer("")
        router.refresh()
      } else {
        throw new Error("Failed to assign producer")
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to assign producer to contract",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const openAssignmentDialog = (contract: Contract) => {
    setSelectedContract(contract)
    setSelectedProducer(contract.producerId || "")
    setAssignmentDialogOpen(true)
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Contract Assignment Panel
          </CardTitle>
        </CardHeader>
        <CardContent>
          {unassignedContracts.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <CheckCircle2 className="h-12 w-12 mx-auto mb-2 text-green-600" />
              <p>All contracts have been assigned to producers</p>
            </div>
          ) : (
            <div className="space-y-4">
              {unassignedContracts.slice(0, 10).map((contract) => (
                <div
                  key={contract.id}
                  className="p-4 border rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  onClick={() => openAssignmentDialog(contract)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-medium">{contract.contractNumber}</span>
                        <Badge variant="outline">{contract.status}</Badge>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {contract.commodity} • {contract.quantity.toLocaleString()} {contract.unit}
                      </p>
                      <p className="text-sm font-semibold mt-1">
                        ${(contract.totalValue / 1000).toFixed(0)}K
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {contract.producerId ? (
                        <Badge variant="secondary">Assigned</Badge>
                      ) : (
                        <Badge variant="destructive">Unassigned</Badge>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          openAssignmentDialog(contract)
                        }}
                      >
                        {contract.producerId ? "Reassign" : "Assign"}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              {unassignedContracts.length > 10 && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => router.push("/contracts?status=pending")}
                >
                  View All {unassignedContracts.length} Unassigned Contracts
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={assignmentDialogOpen} onOpenChange={setAssignmentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Producer to Contract</DialogTitle>
            <DialogDescription>
              Select a producer for {selectedContract?.contractNumber}
            </DialogDescription>
          </DialogHeader>
          {selectedContract && (
            <div className="space-y-4">
              <div>
                <Label>Contract Details</Label>
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-md mt-1">
                  <p className="font-medium">{selectedContract.contractNumber}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {selectedContract.commodity} • {selectedContract.quantity.toLocaleString()} {selectedContract.unit}
                  </p>
                </div>
              </div>
              <div>
                <Label htmlFor="producer">Select Producer *</Label>
                <Select value={selectedProducer} onValueChange={setSelectedProducer}>
                  <SelectTrigger id="producer">
                    <SelectValue placeholder="Choose a producer" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableProducers.length === 0 ? (
                      <SelectItem value="none" disabled>
                        No available producers for this commodity
                      </SelectItem>
                    ) : (
                      availableProducers.map((producer) => (
                        <SelectItem key={producer.id} value={producer.id}>
                          <div className="flex items-center justify-between w-full">
                            <span>{producer.name}</span>
                            <span className="text-xs text-slate-500 ml-2">
                              {producer.availableCapacity.toLocaleString()} available
                            </span>
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {availableProducers.length === 0 && (
                  <p className="text-sm text-amber-600 mt-1">
                    No producers available with sufficient capacity for this contract
                  </p>
                )}
              </div>
              {selectedProducer && (
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-md">
                  <p className="text-sm">
                    <strong>Selected Producer:</strong> {availableProducers.find(p => p.id === selectedProducer)?.name}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Available Capacity: {availableProducers.find(p => p.id === selectedProducer)?.availableCapacity.toLocaleString()} {selectedContract.unit}
                  </p>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignmentDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleAssign} 
              disabled={!selectedProducer || loading || availableProducers.length === 0}
            >
              {loading ? "Assigning..." : "Assign Producer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
