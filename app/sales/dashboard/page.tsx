"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { useToast } from "@/hooks/use-toast"
import { CommodityListing } from "@/components/sales/commodity-listing"
import { BuyerPipeline } from "@/components/sales/buyer-pipeline"
import { PricingHistory } from "@/components/sales/pricing-history"
import { Package, Users, DollarSign } from "lucide-react"

export default function SalesDashboard() {
  const [commoditiesData, setCommoditiesData] = useState<any>(null)
  const [pipelineData, setPipelineData] = useState<any>(null)
  const [pricingData, setPricingData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pricingPeriod, setPricingPeriod] = useState(12)
  const [selectedCommodity, setSelectedCommodity] = useState("")
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()

  const fetchPricingHistory = async (months: number, commodity: string) => {
    try {
      const url = `/api/sales/pricing-history?months=${months}${commodity ? `&commodity=${encodeURIComponent(commodity)}` : ""}`
      const response = await fetch(url)
      if (response.ok) {
        const pricing = await response.json()
        setPricingData(pricing)
      }
    } catch (error) {
      console.error("Error fetching pricing history:", error)
    }
  }

  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)

      // Fetch commodities
      const commoditiesResponse = await fetch("/api/sales/commodities")
      if (commoditiesResponse.ok) {
        const commodities = await commoditiesResponse.json()
        setCommoditiesData(commodities)
      }

      // Fetch buyer pipeline
      const pipelineResponse = await fetch("/api/sales/buyer-pipeline")
      if (pipelineResponse.ok) {
        const pipeline = await pipelineResponse.json()
        setPipelineData(pipeline)
      }

      // Fetch pricing history
      await fetchPricingHistory(pricingPeriod, selectedCommodity)
    } catch (error) {
      console.error("Error fetching sales data:", error)
      setError("Failed to load sales dashboard")
      toast({
        title: "Error",
        description: "Failed to load sales dashboard",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [toast])

  const handleCommodityChange = (commodity: string) => {
    setSelectedCommodity(commodity)
    fetchPricingHistory(pricingPeriod, commodity)
  }

  const handlePeriodChange = (months: number) => {
    setPricingPeriod(months)
    fetchPricingHistory(months, selectedCommodity)
  }

  const retryFetch = () => {
    fetchData()
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Sales Dashboard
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
            Sales Dashboard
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
            Sales Dashboard
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            {session?.user?.name || "Sales Manager"} • Manage buyers, commodities & contracts
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Commodity Listing */}
        {commoditiesData && (
          <div className="lg:col-span-2">
            <CommodityListing 
              commodities={commoditiesData.commodities || []}
              summary={commoditiesData.summary || {}}
            />
          </div>
        )}

        {/* Buyer Pipeline */}
        {pipelineData && (
          <div className="lg:col-span-2">
            <BuyerPipeline 
              buyers={pipelineData.buyers || []}
              summary={pipelineData.summary || {}}
            />
          </div>
        )}

        {/* Pricing History */}
        {pricingData && (
          <div className="lg:col-span-2">
            <PricingHistory 
              commodities={pricingData.commodities || []}
              summary={pricingData.summary || {}}
              onCommodityChange={handleCommodityChange}
              onPeriodChange={handlePeriodChange}
            />
          </div>
        )}
      </div>
    </div>
  )
}
