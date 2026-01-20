"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { EmptyState } from "@/components/empty-state"
import { ErrorState } from "@/components/error-state"
import { CheckCircle2, XCircle, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface Contract {
  id: string
  contractNumber: string
  producerId: string
  buyerId: string
  commodity: string
  totalValue: string
  status: string
  createdAt: string
}

interface Approval {
  id: string
  contractId: string
  department: string
  status: string
  comments?: string | null
  approverName?: string | null
  approvedAt?: string | null
  createdAt: string
}

interface ContractWithApprovals extends Contract {
  approvals?: Approval[]
}

export default function ComplianceApprovalsPage() {
  const [contracts, setContracts] = useState<ContractWithApprovals[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()
  const router = useRouter()

  const fetchContracts = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch("/api/contracts")
      if (response.ok) {
        const data = await response.json()
        
        // Fetch approvals for each contract
        const contractsWithApprovals = await Promise.all(
          data.map(async (contract: Contract) => {
            try {
              const approvalResponse = await fetch(`/api/contracts/${contract.id}/approvals`)
              if (approvalResponse.ok) {
                const approvals = await approvalResponse.json()
                return { ...contract, approvals }
              }
              return { ...contract, approvals: [] }
            } catch (error) {
              console.error(`Error fetching approvals for contract ${contract.id}:`, error)
              return { ...contract, approvals: [] }
            }
          })
        )
        
        setContracts(contractsWithApprovals)
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || "Failed to load contracts")
        toast({
          title: "Error",
          description: errorData.error || "Failed to load contracts",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching contracts:", error)
      setError("Failed to load contracts")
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

  if (loading) {
    return <LoadingSkeleton.TableSkeleton rows={5} columns={7} />
  }

  if (error) {
    return <ErrorState title="Failed to load approvals" description={error} onRetry={fetchContracts} />
  }

  // Filter contracts that need approval or are pending
  const pendingContracts = contracts.filter(
    (c) => c.status === "pending" || c.status === "draft"
  )

  const getApprovalStatus = (contract: ContractWithApprovals) => {
    if (!contract.approvals || contract.approvals.length === 0) {
      return "No approvals"
    }
    const allApproved = contract.approvals.every((a) => a.status === "approved")
    const anyRejected = contract.approvals.some((a) => a.status === "rejected")
    const anyPending = contract.approvals.some((a) => a.status === "pending")

    if (anyRejected) return "rejected"
    if (allApproved) return "approved"
    if (anyPending) return "pending"
    return "partial"
  }

  const getApprovalIcon = (status: string) => {
    switch (status) {
      case "approved":
        return <CheckCircle2 className="h-5 w-5 text-green-600" />
      case "rejected":
        return <XCircle className="h-5 w-5 text-red-600" />
      default:
        return <Clock className="h-5 w-5 text-yellow-600" />
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Compliance Approvals</h1>
        <p className="text-slate-600 mt-1">Manage contract approvals and compliance checks</p>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Pending Approval</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {pendingContracts.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {contracts.filter((c) => getApprovalStatus(c) === "approved").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Rejected</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {contracts.filter((c) => getApprovalStatus(c) === "rejected").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Contracts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{contracts.length}</div>
          </CardContent>
        </Card>
      </div>

      {contracts.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No contracts found"
          description="No contracts requiring approval at this time"
        />
      ) : (
        <EnhancedTable
          columns={[
            {
              header: "Contract #",
              accessor: "contractNumber",
              sortable: true,
              render: (v, row) => (
                <Button
                  variant="link"
                  className="p-0 h-auto font-medium"
                  onClick={() => router.push(`/contracts/${row.id}`)}
                >
                  {v}
                </Button>
              ),
            },
            {
              header: "Commodity",
              accessor: "commodity",
              sortable: true,
              filterable: true,
            },
            {
              header: "Total Value",
              accessor: "totalValue",
              sortable: true,
              render: (v) => `$${parseFloat(v || "0").toLocaleString()}`,
            },
            {
              header: "Status",
              accessor: "status",
              render: (v) => <StatusBadge status={v} />,
              sortable: true,
              filterable: true,
            },
            {
              header: "Approval Status",
              accessor: "approvals",
              render: (v, row) => {
                const status = getApprovalStatus(row)
                return (
                  <div className="flex items-center gap-2">
                    {getApprovalIcon(status)}
                    <Badge
                      variant={
                        status === "approved"
                          ? "default"
                          : status === "rejected"
                          ? "destructive"
                          : "secondary"
                      }
                    >
                      {status}
                    </Badge>
                  </div>
                )
              },
            },
            {
              header: "Approvals",
              accessor: "approvals",
              render: (v) => {
                if (!v || v.length === 0) return "N/A"
                const approved = v.filter((a: Approval) => a.status === "approved").length
                const total = v.length
                return `${approved}/${total}`
              },
            },
            {
              header: "Created",
              accessor: "createdAt",
              render: (v) => new Date(v).toLocaleDateString(),
              sortable: true,
            },
            {
              header: "Actions",
              accessor: "id",
              render: (v) => (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/contracts/${v}`)}
                >
                  View Details
                </Button>
              ),
              sortable: false,
            },
          ]}
          data={contracts}
          searchable={true}
          searchPlaceholder="Search contracts..."
          pagination={true}
          pageSize={10}
          onRowClick={(row) => router.push(`/contracts/${row.id}`)}
          exportFilename="compliance-approvals"
        />
      )}
    </div>
  )
}
