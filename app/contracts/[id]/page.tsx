"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { StatusBadge } from "@/components/status-badge"
import { ContractDocumentList } from "@/components/contract-document-list"
import { ContractApprovalCard } from "@/components/contract-approval-card"
import { ContractProgress } from "@/components/charts/contract-progress"
import { Breadcrumb } from "@/components/breadcrumb"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useSession } from "next-auth/react"
import { usePermissions } from "@/hooks/use-permissions"
import { WorkflowProgressIndicator } from "@/components/workflow-progress-indicator"
import { StatusChangeDialog } from "@/components/status-change-dialog"
import { StatusHistoryTimeline } from "@/components/status-history-timeline"
import { InventoryReservationDialog } from "@/components/inventory-reservation-dialog"
import { ExportPermitApplicationDialog } from "@/components/compliance/export-permit-application-dialog"
import { Settings, Package, PenSquare, FileCheck } from "lucide-react"
import { DownloadPDFButton, PrintButton } from "@/components/action-buttons"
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

interface Contract {
  id: string
  contractNumber: string
  producerId: string
  buyerId: string
  quantity: string
  unit: string
  commodity: string
  unitPrice: string
  currency: string
  totalValue: string
  destination: string
  origin: string
  shipDate?: string | null
  deliveryDate?: string | null
  status: string
  paymentTerms?: string | null
  incoterms?: string | null
  notes?: string | null
  createdAt: string
  updatedAt: string
}

interface Approval {
  id: string
  department: string
  status: "pending" | "approved" | "rejected" | "requires-changes"
  comments?: string | null
  approverName?: string | null
  approverEmail?: string | null
  approvedAt?: string | null
  createdAt: string
}

export default function ContractDetailPage() {
  const params = useParams()
  const router = useRouter()
  const contractId = params.id as string
  const [contract, setContract] = useState<Contract | null>(null)
  const [approvals, setApprovals] = useState<Approval[]>([])
  const [loading, setLoading] = useState(true)
  const [statusDialogOpen, setStatusDialogOpen] = useState(false)
  const [reservationDialogOpen, setReservationDialogOpen] = useState(false)
  const [signDialogOpen, setSignDialogOpen] = useState(false)
  const [permitDialogOpen, setPermitDialogOpen] = useState(false)
  const [signing, setSigning] = useState(false)
  const { toast } = useToast()
  const { data: session } = useSession()
  const { has, isRole } = usePermissions()
  const canApprove = has("approve-contract")
  const canEdit = has("edit-contract")
  const canDelete = has("delete-contract")
  const canCreateShipment = has("create-shipment")
  const canCreateInvoice = has("create-invoice")
  const canReserveInventory = has("view-producers") // Operations managers can reserve inventory
  const canApplyForPermit = has("create-contract") // Operations managers and sales managers can apply
  const isBuyer = isRole("Foreign Buyer")
  const canSign = isBuyer && contract && (contract.status === "pending" || contract.status === "active")
  const canApplyPermit = canApplyForPermit && contract && (contract.status === "signed" || contract.status === "active")
  const canChangeStatus = has("edit-contract") && contract && contract.status !== "completed" && contract.status !== "cancelled"

  const fetchContractData = async () => {
    try {
      setLoading(true)
      const [contractResponse, approvalsResponse] = await Promise.all([
        fetch(`/api/contracts/${contractId}`),
        fetch(`/api/contracts/${contractId}/approvals`),
      ])

      if (contractResponse.ok) {
        const contractData = await contractResponse.json()
        setContract(contractData)
      } else {
        toast({
          title: "Error",
          description: "Failed to load contract",
          variant: "destructive",
        })
      }

      if (approvalsResponse.ok) {
        const approvalsData = await approvalsResponse.json()
        // Map API response to component expected format
        setApprovals(approvalsData.map((a: any) => ({
          ...a,
          status: a.status === "approved" || a.status === "rejected" || a.status === "pending" 
            ? a.status 
            : "pending" as "pending" | "approved" | "rejected"
        })))
      }
    } catch (error) {
      console.error("Error fetching contract:", error)
      toast({
        title: "Error",
        description: "Failed to load contract",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (contractId) {
      fetchContractData()
    }
  }, [contractId, toast])

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this contract?")) return

    try {
      const response = await fetch(`/api/contracts/${contractId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Contract deleted successfully",
        })
        router.push("/contracts")
      } else {
        toast({
          title: "Error",
          description: "Failed to delete contract",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error deleting contract:", error)
      toast({
        title: "Error",
        description: "Failed to delete contract",
        variant: "destructive",
      })
    }
  }

  const handleSignContract = async () => {
    if (!contract) return

    setSigning(true)
    try {
      const response = await fetch(`/api/contracts/${contractId}/buyer-sign`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          signature: `Digitally signed by ${session?.user?.name || session?.user?.email} on ${new Date().toISOString()}`,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Contract signed successfully",
        })
        setSignDialogOpen(false)
        fetchContractData()
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to sign contract",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error signing contract:", error)
      toast({
        title: "Error",
        description: "Failed to sign contract",
        variant: "destructive",
      })
    } finally {
      setSigning(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="p-6 text-center text-slate-600">Loading contract...</div>
      </div>
    )
  }

  if (!contract) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">Contract not found</p>
          <Button onClick={() => router.push("/contracts")}>
            Back to Contracts
          </Button>
        </div>
      </div>
    )
  }


  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Contracts", href: "/contracts" },
          { label: contract.contractNumber },
        ]}
      />

      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">{contract.contractNumber}</h1>
          <p className="text-slate-600 mt-1">Contract Details</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canSign && (
            <Button
              variant="success"
              onClick={() => setSignDialogOpen(true)}
            >
              <PenSquare className="h-4 w-4 mr-2" />
              Sign Contract
            </Button>
          )}
          {canReserveInventory && contract.status !== "completed" && contract.status !== "cancelled" && (
            <Button
              variant="outline"
              onClick={() => setReservationDialogOpen(true)}
            >
              <Package className="h-4 w-4 mr-2" />
              Reserve Inventory
            </Button>
          )}
          {canCreateShipment && (
            <Button
              variant="outline"
              onClick={() => router.push(`/shipments/new?contractId=${contractId}`)}
            >
              Create Shipment
            </Button>
          )}
          {canCreateInvoice && (
            <Button
              variant="outline"
              onClick={() => router.push(`/finance/invoices/new?contractId=${contractId}`)}
            >
              Generate Invoice
            </Button>
          )}
          {canApplyPermit && (
            <Button
              variant="outline"
              onClick={() => setPermitDialogOpen(true)}
              className="border-blue-300 text-blue-700 hover:bg-blue-50"
            >
              <FileCheck className="h-4 w-4 mr-2" />
              Apply for Export Permit
            </Button>
          )}
          {canEdit && (
            <Button onClick={() => router.push(`/contracts/${contractId}/edit`)}>
              Edit
            </Button>
          )}
          {canDelete && (
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          )}
          <DownloadPDFButton entityType="contract" entityId={contractId} />
          <PrintButton entityType="contract" entityId={contractId} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contract Progress */}
          <ContractProgress
            contract={{
              id: contract.id,
              contractNumber: contract.contractNumber,
              status: contract.status,
              approvals: approvals,
            }}
          />
          <Card>
            <CardHeader>
              <CardTitle>Contract Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm text-slate-600">Status</p>
                    {canChangeStatus && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => setStatusDialogOpen(true)}
                        title="Change status"
                      >
                        <Settings className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                  <StatusBadge status={contract.status} />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Currency</p>
                  <p className="font-medium">{contract.currency}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Commodity</p>
                  <p className="font-medium">{contract.commodity}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Quantity</p>
                  <p className="font-medium">
                    {contract.quantity} {contract.unit}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Unit Price</p>
                  <p className="font-medium">
                    {contract.currency} {Number(contract.unitPrice).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Total Value</p>
                  <p className="font-bold text-lg">
                    {contract.currency} {Number(contract.totalValue).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Origin</p>
                  <p className="font-medium">{contract.origin}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Destination</p>
                  <p className="font-medium">{contract.destination}</p>
                </div>
                {contract.shipDate && (
                  <div>
                    <p className="text-sm text-slate-600">Ship Date</p>
                    <p className="font-medium">
                      {new Date(contract.shipDate).toLocaleDateString()}
                    </p>
                  </div>
                )}
                {contract.deliveryDate && (
                  <div>
                    <p className="text-sm text-slate-600">Delivery Date</p>
                    <p className="font-medium">
                      {new Date(contract.deliveryDate).toLocaleDateString()}
                    </p>
                  </div>
                )}
                {contract.paymentTerms && (
                  <div>
                    <p className="text-sm text-slate-600">Payment Terms</p>
                    <p className="font-medium">{contract.paymentTerms}</p>
                  </div>
                )}
                {contract.incoterms && (
                  <div>
                    <p className="text-sm text-slate-600">Incoterms</p>
                    <p className="font-medium">{contract.incoterms}</p>
                  </div>
                )}
              </div>
              {contract.notes && (
                <div className="pt-4 border-t">
                  <p className="text-sm text-slate-600 mb-2">Notes</p>
                  <p className="text-slate-900">{contract.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Documents */}
          <Card>
            <CardHeader>
              <CardTitle>Documents</CardTitle>
            </CardHeader>
            <CardContent>
              <ContractDocumentList contractId={contract.id} />
            </CardContent>
          </Card>

          {/* Status History */}
          <StatusHistoryTimeline entityType="contract" entityId={contractId} />
        </div>

        {/* Approvals Sidebar */}
        <div className="space-y-6">
          {/* Workflow Progress */}
          {approvals.length > 0 && (
            <WorkflowProgressIndicator
              approvals={approvals}
              title="Approval Progress"
            />
          )}

          <Card>
            <CardHeader>
              <CardTitle>Approvals</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {approvals.map((approval) => (
                  <ContractApprovalCard
                    key={approval.id}
                    approval={approval}
                    contractId={contractId}
                    onUpdate={fetchContractData}
                    canApprove={canApprove}
                  />
                ))}
                {approvals.length === 0 && (
                  <p className="text-sm text-slate-500">No approvals yet</p>
                )}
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
                  {new Date(contract.createdAt).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-slate-600">Last Updated</p>
                <p className="font-medium">
                  {new Date(contract.updatedAt).toLocaleString()}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Status Change Dialog */}
      {contract && (
        <StatusChangeDialog
          open={statusDialogOpen}
          onOpenChange={setStatusDialogOpen}
          currentStatus={contract.status}
          entityType="contract"
          entityId={contractId}
          availableStatuses={[
            "draft",
            "pending",
            "active",
            "shipped",
            "completed",
            "cancelled",
          ]}
          onStatusChange={fetchContractData}
          requireComment={contract.status === "cancelled"}
        />
      )}

      {/* Inventory Reservation Dialog */}
      {contract && (
        <InventoryReservationDialog
          open={reservationDialogOpen}
          onOpenChange={setReservationDialogOpen}
          contractId={contract.id}
          contractCommodity={contract.commodity}
          contractQuantity={contract.quantity}
          contractUnit={contract.unit}
          producerId={contract.producerId}
          onSuccess={fetchContractData}
        />
      )}

      {/* Export Permit Application Dialog */}
      {contract && (
        <ExportPermitApplicationDialog
          open={permitDialogOpen}
          onOpenChange={setPermitDialogOpen}
          contractId={contract.id}
          contractNumber={contract.contractNumber}
          commodity={contract.commodity}
          quantity={contract.quantity}
          unit={contract.unit}
          origin={contract.origin || "Ghana"}
          destination={contract.destination}
          onSuccess={fetchContractData}
        />
      )}

      {/* Sign Contract Dialog */}
      <Dialog open={signDialogOpen} onOpenChange={setSignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign Contract</DialogTitle>
            <DialogDescription>
              By signing this contract, you agree to the terms and conditions. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-slate-50 p-4 rounded-lg">
              <p className="text-sm font-medium mb-2">Contract Details:</p>
              <p className="text-sm text-slate-600">Contract Number: {contract?.contractNumber}</p>
              <p className="text-sm text-slate-600">Commodity: {contract?.commodity}</p>
              <p className="text-sm text-slate-600">Total Value: {contract?.currency} {parseFloat(contract?.totalValue || "0").toLocaleString()}</p>
            </div>
            <div>
              <Label>I confirm that I have read and agree to the terms of this contract</Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSignDialogOpen(false)}
              disabled={signing}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSignContract}
              disabled={signing}
              variant="success"
            >
              {signing ? "Signing..." : "Sign Contract"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
