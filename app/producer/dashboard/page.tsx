"use client"

import { StatCard } from "@/components/stat-card"
import { EnhancedTable } from "@/components/enhanced-table"
import { StatusBadge } from "@/components/status-badge"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { CheckCircle2, XCircle, Loader2 } from "lucide-react"

interface Contract {
  id: string
  contractNumber: string
  buyerId: string
  buyer?: { name: string }
  commodity: string
  quantity: string
  totalValue: string
  status: string
}

export default function ProducerDashboard() {
  const [contracts, setContracts] = useState<Contract[]>([])
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const { toast } = useToast()
  const [acceptDialogOpen, setAcceptDialogOpen] = useState(false)
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false)
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null)
  const [comments, setComments] = useState("")
  const [processing, setProcessing] = useState(false)

  useEffect(() => {
    fetchContracts()
  }, [])

  const fetchContracts = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/contracts?producer=true')
      if (response.ok) {
        const data = await response.json()
        setContracts(data)
      } else {
        toast({
          title: "Error",
          description: "Failed to load contracts",
          variant: "destructive",
        })
      }
    } catch (err) {
      console.error('Error fetching contracts:', err)
      toast({
        title: "Error",
        description: "Failed to load contracts",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleAccept = async () => {
    if (!selectedContract) return

    setProcessing(true)
    try {
      const response = await fetch(`/api/contracts/${selectedContract.id}/producer-accept`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ comments }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Contract accepted successfully",
        })
        setAcceptDialogOpen(false)
        setSelectedContract(null)
        setComments("")
        fetchContracts()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to accept contract",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error accepting contract:", error)
      toast({
        title: "Error",
        description: "Failed to accept contract",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  const handleReject = async () => {
    if (!selectedContract) return

    setProcessing(true)
    try {
      const response = await fetch(`/api/contracts/${selectedContract.id}/producer-reject`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          reason: "Producer rejection",
          comments 
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Contract rejected successfully",
        })
        setRejectDialogOpen(false)
        setSelectedContract(null)
        setComments("")
        fetchContracts()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to reject contract",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error rejecting contract:", error)
      toast({
        title: "Error",
        description: "Failed to reject contract",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  const openAcceptDialog = (contract: Contract) => {
    setSelectedContract(contract)
    setComments("")
    setAcceptDialogOpen(true)
  }

  const openRejectDialog = (contract: Contract) => {
    setSelectedContract(contract)
    setComments("")
    setRejectDialogOpen(true)
  }

  if (loading) {
    return <div className="p-6">Loading...</div>
  }

  const pendingContracts = contracts.filter((c) => c.status === "draft" || c.status === "pending")
  const activeContracts = contracts.filter((c) => c.status === "active" || c.status === "accepted")

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Producer Dashboard</h1>
        <p className="text-slate-600">Manage your inventory and orders</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          label="Active Contracts"
          value={activeContracts.length}
          icon="📄"
          color="blue"
        />
        <StatCard
          label="Pending Review"
          value={pendingContracts.length}
          icon="⏳"
          color="amber"
        />
        <StatCard
          label="Total Contracts"
          value={contracts.length}
          icon="📋"
          color="green"
        />
        <StatCard
          label="Total Revenue"
          value={`$${contracts.reduce((sum, c) => sum + parseFloat(c.totalValue || "0"), 0).toLocaleString()}`}
          icon="💰"
          color="green"
        />
      </div>

      {/* Contracts Table */}
      <EnhancedTable
        title="My Contracts"
        columns={[
          {
            header: "Contract #",
            accessor: "contractNumber",
            sortable: true,
          },
          {
            header: "Buyer",
            accessor: "buyer",
            render: (v, row) => row.buyer?.name || "N/A",
            sortable: true,
          },
          {
            header: "Commodity",
            accessor: "commodity",
            sortable: true,
            filterable: true,
          },
          {
            header: "Quantity",
            accessor: "quantity",
            sortable: true,
          },
          {
            header: "Value",
            accessor: "totalValue",
            render: (v) => `$${parseFloat(v || "0").toLocaleString()}`,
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
              { label: "Accepted", value: "accepted" },
              { label: "Active", value: "active" },
              { label: "Rejected", value: "rejected" },
            ],
          },
          {
            header: "Actions",
            accessor: "id",
            render: (v, row) => {
              const canAcceptReject = row.status === "draft" || row.status === "pending"
              return (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/contracts/${v}`)}
                  >
                    View
                  </Button>
                  {canAcceptReject && (
                    <>
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => openAcceptDialog(row)}
                      >
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        Accept
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => openRejectDialog(row)}
                      >
                        <XCircle className="mr-1 h-3 w-3" />
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              )
            },
            sortable: false,
          },
        ]}
        data={contracts}
        searchable={true}
        searchPlaceholder="Search contracts..."
        pagination={true}
        pageSize={10}
      />

      {/* Accept Dialog */}
      <Dialog open={acceptDialogOpen} onOpenChange={setAcceptDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Accept Contract</DialogTitle>
            <DialogDescription>
              Are you sure you want to accept contract {selectedContract?.contractNumber}? 
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="comments">Comments (Optional)</Label>
              <Textarea
                id="comments"
                placeholder="Add any comments about accepting this contract..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="mt-2"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setAcceptDialogOpen(false)
                setComments("")
              }}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAccept}
              disabled={processing}
              variant="success"
            >
              {processing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Accepting...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Accept Contract
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Contract</DialogTitle>
            <DialogDescription>
              Please provide a reason for rejecting contract {selectedContract?.contractNumber}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="reject-comments">Reason for Rejection *</Label>
              <Textarea
                id="reject-comments"
                placeholder="Please explain why you are rejecting this contract..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="mt-2"
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRejectDialogOpen(false)
                setComments("")
              }}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={processing || !comments.trim()}
            >
              {processing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Rejecting...
                </>
              ) : (
                <>
                  <XCircle className="mr-2 h-4 w-4" />
                  Reject Contract
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
