"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { useToast } from "@/hooks/use-toast"
import { ProducerCapacityDashboard } from "@/components/operations/producer-capacity-dashboard"
import { InventoryReadinessTracker } from "@/components/operations/inventory-readiness-tracker"
import { ContractAssignmentPanel } from "@/components/operations/contract-assignment-panel"
import { ProductionDeadlineManager } from "@/components/operations/production-deadline-manager"
import { Settings, Package, Factory, Calendar } from "lucide-react"

export default function OperationsDashboard() {
  const [capacityData, setCapacityData] = useState<any>(null)
  const [readinessData, setReadinessData] = useState<any>(null)
  const [contracts, setContracts] = useState<any[]>([])
  const [producers, setProducers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()

  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)

      // Fetch producer capacity
      const capacityResponse = await fetch("/api/operations/producer-capacity")
      if (capacityResponse.ok) {
        const capacity = await capacityResponse.json()
        setCapacityData(capacity)
        setProducers(capacity.producers || [])
      }

      // Fetch inventory readiness
      const readinessResponse = await fetch("/api/operations/inventory-readiness")
      if (readinessResponse.ok) {
        const readiness = await readinessResponse.json()
        setReadinessData(readiness)
      }

      // Fetch contracts for assignment panel
      const contractsResponse = await fetch("/api/contracts?status=pending,active,draft")
      if (contractsResponse.ok) {
        const contractsData = await contractsResponse.json()
        setContracts(contractsData)
      }
    } catch (error) {
      console.error("Error fetching operations data:", error)
      setError("Failed to load operations dashboard")
      toast({
        title: "Error",
        description: "Failed to load operations dashboard",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [toast])

  const retryFetch = () => {
    fetchData()
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Operations Dashboard
          </h1>
          <p className="text-slate-600 dark:text-slate-400">Loading...</p>
        </div>
        <LoadingSkeleton />
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Operations Dashboard
          </h1>
        </div>
        <ErrorState title="Failed to load dashboard" description={error} onRetry={retryFetch} />
      </div>
    )
  }

  // Prepare contract deadline data
  const deadlineContracts = readinessData?.contracts?.map((c: any) => ({
    contractId: c.contractId,
    contractNumber: c.contractNumber,
    commodity: c.commodity,
    quantity: c.requiredQuantity,
    unit: c.unit,
    producerName: null, // Would need to fetch from contract
    shipDate: c.shipDate,
    deliveryDate: c.deliveryDate,
    status: c.status,
    daysUntilShip: c.daysUntilShip,
    isOverdue: c.isOverdue,
    isApproaching: c.isDeadlineApproaching,
  })) || []

  // Prepare contracts for assignment (simplified)
  const assignmentContracts = contracts.map((c: any) => ({
    id: c.id,
    contractNumber: c.contractNumber,
    commodity: c.commodity,
    quantity: Number(c.quantity),
    unit: c.unit,
    totalValue: Number(c.totalValue),
    status: c.status,
    producerId: c.producerId,
    producerName: null, // Would need to join with producers
  }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Operations Dashboard
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            {session?.user?.name || "Operations Manager"} • Producer & Inventory Management
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Producer Capacity Dashboard */}
        {capacityData && (
          <div className="lg:col-span-2">
            <ProducerCapacityDashboard 
              producers={capacityData.producers || []}
              summary={capacityData.summary || {}}
            />
          </div>
        )}

        {/* Contract Assignment Panel */}
        <ContractAssignmentPanel 
          contracts={assignmentContracts}
          producers={producers}
        />

        {/* Inventory Readiness Tracker */}
        {readinessData && (
          <div className="lg:col-span-2">
            <InventoryReadinessTracker 
              contracts={readinessData.contracts || []}
              summary={readinessData.summary || {}}
            />
          </div>
        )}

        {/* Production Deadline Manager */}
        <div className="lg:col-span-2">
          <ProductionDeadlineManager 
            contracts={deadlineContracts}
          />
        </div>
      </div>
    </div>
  )
}
