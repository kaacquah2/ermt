"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { FileText } from "lucide-react"
import { StatusBadge } from "@/components/status-badge"
import { ContractDocumentList } from "@/components/contract-document-list"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { usePermissions } from "@/hooks/use-permissions"
import { RefreshButton } from "@/components/action-buttons"

interface Contract {
  id: string
  contractNumber: string
  producerId: string
  buyerId: string
  quantity: string
  unit: string
  commodity: string
  totalValue: string
  destination: string
  status: string
  approvals?: Array<{
    department: string
    status: string
    approverName?: string
    approvedAt?: string
  }>
}

export default function ContractsPage() {
  const [contracts, setContracts] = useState<Contract[]>([])
  const [loading, setLoading] = useState(true)
  const [contractApprovals, setContractApprovals] = useState<Record<string, Contract['approvals']>>({})
  const { toast } = useToast()
  const router = useRouter()
  const { has } = usePermissions()
  
  const canEdit = has("edit-contract")
  const canDelete = has("delete-contract")

  const fetchContracts = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/contracts")
      if (response.ok) {
        const data = await response.json()
        setContracts(data)
        
        // Fetch approvals for each contract
        const approvalsMap: Record<string, Contract['approvals']> = {}
        await Promise.all(
          data.map(async (contract: Contract) => {
            try {
              const approvalResponse = await fetch(`/api/contracts/${contract.id}/approvals`)
              if (approvalResponse.ok) {
                const approvals = await approvalResponse.json()
                approvalsMap[contract.id] = approvals
              }
            } catch (error) {
              console.error(`Error fetching approvals for contract ${contract.id}:`, error)
            }
          })
        )
        setContractApprovals(approvalsMap)
      } else {
        toast({
          title: "Error",
          description: "Failed to load contracts",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching contracts:", error)
      toast({
        title: "Error",
        description: "Failed to load contracts",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchContracts()
  }, [])

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchContracts()
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  const handleDelete = async (contractId: string) => {
    if (!confirm("Are you sure you want to delete this contract?")) return

    // Optimistic update - remove from UI immediately
    const contractToDelete = contracts.find((c) => c.id === contractId)
    setContracts((prev) => prev.filter((c) => c.id !== contractId))

    try {
      const response = await fetch(`/api/contracts/${contractId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Contract deleted successfully",
        })
        // Refetch to ensure consistency
        fetchContracts()
      } else {
        // Rollback on error
        if (contractToDelete) {
          setContracts((prev) => [...prev, contractToDelete].sort((a, b) => 
            a.contractNumber.localeCompare(b.contractNumber)
          ))
        }
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to delete contract",
          variant: "destructive",
        })
      }
    } catch (error) {
      // Rollback on error
      if (contractToDelete) {
        setContracts((prev) => [...prev, contractToDelete].sort((a, b) => 
          a.contractNumber.localeCompare(b.contractNumber)
        ))
      }
      console.error("Error deleting contract:", error)
      toast({
        title: "Error",
        description: "Failed to delete contract. Please try again.",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Export Contracts</h1>
            <p className="text-slate-600 dark:text-slate-400 mt-1">Manage contracts and approvals</p>
          </div>
        </div>
        <LoadingSkeleton.TableSkeleton rows={5} columns={7} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Export Contracts</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">Manage contracts and approvals</p>
        </div>
        <div className="flex gap-2">
          <RefreshButton onRefresh={fetchContracts} loading={loading} />
          <Button onClick={() => router.push("/contracts/new")}>
            + New Contract
          </Button>
        </div>
      </div>

      {contracts.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No contracts found"
          description="Get started by creating your first export contract"
          action={{
            label: "Create Your First Contract",
            onClick: () => router.push("/contracts/new"),
          }}
        />
      ) : (
        <>
          <EnhancedTable
            columns={[
              { header: "Contract #", accessor: "contractNumber", sortable: true },
              { header: "Commodity", accessor: "commodity", sortable: true, filterable: true },
              {
                header: "Quantity",
                accessor: "quantity",
                render: (v, row) => `${v} ${row.unit}`,
                sortable: true,
              },
              {
                header: "Value",
                accessor: "totalValue",
                render: (v) => `$${Number(v).toLocaleString()}`,
                sortable: true,
              },
              { header: "Destination", accessor: "destination", sortable: true, filterable: true },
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
                  { label: "Active", value: "active" },
                  { label: "Shipped", value: "shipped" },
                  { label: "Completed", value: "completed" },
                  { label: "Cancelled", value: "cancelled" },
                ],
              },
              {
                header: "Actions",
                accessor: "id",
                sortable: false,
                render: (id) => (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        router.push(`/contracts/${id}`)
                      }}
                    >
                      View
                    </Button>
                    {canEdit && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          router.push(`/contracts/${id}/edit`)
                        }}
                      >
                        Edit
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDelete(id)
                        }}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
            data={contracts}
            searchable={true}
            searchPlaceholder="Search contracts..."
            pagination={true}
            pageSize={10}
            onRowClick={(row) => router.push(`/contracts/${row.id}`)}
          />

          {/* Contract Details */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {contracts.map((contract) => (
              <div key={contract.id} className="bg-white rounded-lg border border-slate-200 p-6 space-y-4">
                <div>
                  <h3 className="font-semibold text-slate-900 mb-4">{contract.contractNumber}</h3>
                  <div className="space-y-3">
                    {contractApprovals[contract.id]?.map((approval) => (
                      <div key={approval.department} className="flex items-center justify-between">
                        <span className="text-sm text-slate-600 capitalize">{approval.department} Approval</span>
                        {approval.status === 'approved' ? (
                          <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded">
                            ✓ Approved {approval.approverName && `by ${approval.approverName}`}
                          </span>
                        ) : approval.status === 'rejected' ? (
                          <span className="px-2 py-1 bg-red-100 text-red-800 text-xs rounded">✗ Rejected</span>
                        ) : (
                          <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded">⏳ Pending</span>
                        )}
                      </div>
                    ))}
                    {(!contractApprovals[contract.id] || (contractApprovals[contract.id]?.length ?? 0) === 0) && (
                      <p className="text-sm text-slate-500">No approvals yet</p>
                    )}
                  </div>
                </div>
                
                <div className="pt-4 border-t border-slate-200">
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">Documents</h4>
                  <ContractDocumentList contractId={contract.id} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
