"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { Card, CardContent } from "@/components/ui/card"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { useToast } from "@/hooks/use-toast"
import { EscrowDepositConfirmation } from "@/components/bank/escrow-deposit-confirmation"
import { MilestoneFundRelease } from "@/components/bank/milestone-fund-release"
import { TransactionReferenceManagement } from "@/components/bank/transaction-reference-management"
import { Building2 } from "lucide-react"

export default function BankDashboard() {
  const [depositsData, setDepositsData] = useState<any>(null)
  const [releasesData, setReleasesData] = useState<any>(null)
  const [referencesData, setReferencesData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { data: session } = useSession()
  const { toast } = useToast()

  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)

      const [depositsResponse, releasesResponse, referencesResponse] = await Promise.all([
        fetch("/api/bank/escrow-deposits"),
        fetch("/api/bank/fund-releases"),
        fetch("/api/bank/transaction-references"),
      ])

      if (depositsResponse.ok) {
        const deposits = await depositsResponse.json()
        setDepositsData(deposits)
      }

      if (releasesResponse.ok) {
        const releases = await releasesResponse.json()
        setReleasesData(releases)
      }

      if (referencesResponse.ok) {
        const references = await referencesResponse.json()
        setReferencesData(references)
      }
    } catch (error) {
      console.error("Error fetching bank data:", error)
      setError("Failed to load bank dashboard")
      toast({
        title: "Error",
        description: "Failed to load bank dashboard",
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
            Bank Dashboard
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
            Bank Dashboard
          </h1>
        </div>
        <ErrorState title="Failed to load dashboard" description={error} onRetry={retryFetch} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Bank Dashboard
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            {session?.user?.name || "Bank Provider"} • Payment processing & escrow management
          </p>
        </div>
      </div>

      {/* Escrow Deposit Confirmation */}
      {depositsData && (
        <EscrowDepositConfirmation 
          deposits={depositsData.deposits || []}
          summary={depositsData.summary || {}}
        />
      )}

      {/* Milestone-Based Fund Release */}
      {releasesData && (
        <MilestoneFundRelease 
          releases={releasesData.releases || []}
          summary={releasesData.summary || {}}
        />
      )}

      {/* Transaction Reference Management */}
      {referencesData && (
        <TransactionReferenceManagement 
          transactions={referencesData.transactions || []}
          summary={referencesData.summary || {}}
        />
      )}
    </div>
  )
}
