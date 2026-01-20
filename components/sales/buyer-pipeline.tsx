"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Users, Mail, Calendar, DollarSign, FileText } from "lucide-react"
import { useRouter } from "next/navigation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface Buyer {
  buyerId: string
  buyerName: string
  buyerEmail: string
  buyerCountry: string
  buyerCity: string | null
  kycStatus: string
  status: string
  totalContracts: number
  activeContracts: number
  totalValue: number
  lastContractDate: string | null
  lastMessageDate: string | null
  recentContractStatus: string | null
  daysSinceLastContact: number | null
  daysSinceLastContract: number | null
  pipelineStage: 'lead' | 'prospect' | 'negotiation' | 'contract' | 'customer' | 'inactive'
}

interface BuyerPipelineProps {
  buyers: Buyer[]
  summary: {
    total: number
    lead: number
    prospect: number
    negotiation: number
    contract: number
    customer: number
    inactive: number
  }
}

export function BuyerPipeline({ buyers, summary }: BuyerPipelineProps) {
  const router = useRouter()

  const getStageColor = (stage: string) => {
    switch (stage) {
      case 'negotiation':
        return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400'
      case 'contract':
        return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/20 dark:text-green-400'
      case 'prospect':
        return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400'
      case 'customer':
        return 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/20 dark:text-purple-400'
      case 'lead':
        return 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-400'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const formatDaysAgo = (days: number | null) => {
    if (days === null) return 'Never'
    if (days === 0) return 'Today'
    if (days === 1) return 'Yesterday'
    if (days < 30) return `${days} days ago`
    if (days < 365) return `${Math.floor(days / 30)} months ago`
    return `${Math.floor(days / 365)} years ago`
  }

  const buyersByStage = {
    negotiation: buyers.filter(b => b.pipelineStage === 'negotiation'),
    contract: buyers.filter(b => b.pipelineStage === 'contract'),
    prospect: buyers.filter(b => b.pipelineStage === 'prospect'),
    customer: buyers.filter(b => b.pipelineStage === 'customer'),
    lead: buyers.filter(b => b.pipelineStage === 'lead'),
    inactive: buyers.filter(b => b.pipelineStage === 'inactive'),
  }

  const renderBuyerCard = (buyer: Buyer) => (
    <div
      key={buyer.buyerId}
      className="p-4 border rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
      onClick={() => router.push(`/buyers/${buyer.buyerId}`)}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <h3 className="font-semibold text-lg">{buyer.buyerName}</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1">
            <Mail className="h-3 w-3" />
            {buyer.buyerEmail}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {[buyer.buyerCity, buyer.buyerCountry].filter(Boolean).join(', ')}
          </p>
        </div>
        <Badge variant="outline" className={getStageColor(buyer.pipelineStage)}>
          {buyer.pipelineStage}
        </Badge>
      </div>
      
      <div className="grid grid-cols-2 gap-4 mt-4">
        <div>
          <p className="text-xs text-slate-500 mb-1">Contracts</p>
          <p className="font-semibold">
            {buyer.totalContracts} total
            {buyer.activeContracts > 0 && (
              <span className="text-green-600 ml-1">({buyer.activeContracts} active)</span>
            )}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 mb-1">Total Value</p>
          <p className="font-semibold">${(buyer.totalValue / 1000).toFixed(0)}K</p>
        </div>
        <div>
          <p className="text-xs text-slate-500 mb-1">Last Contact</p>
          <p className="text-sm">{formatDaysAgo(buyer.daysSinceLastContact)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500 mb-1">Last Contract</p>
          <p className="text-sm">{formatDaysAgo(buyer.daysSinceLastContract)}</p>
        </div>
      </div>

      <div className="flex gap-2 mt-4">
        <Button
          variant="outline"
          size="sm"
          onClick={(e) => {
            e.stopPropagation()
            router.push(`/contracts/new?buyerId=${buyer.buyerId}`)
          }}
        >
          <FileText className="h-4 w-4 mr-1" />
          New Contract
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={(e) => {
            e.stopPropagation()
            router.push(`/messages?buyerId=${buyer.buyerId}`)
          }}
        >
          <Mail className="h-4 w-4 mr-1" />
          Message
        </Button>
      </div>
    </div>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Buyer Pipeline
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Summary Cards */}
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mb-6">
          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded border border-blue-200 dark:border-blue-800 text-center">
            <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{summary.negotiation}</p>
            <p className="text-xs text-blue-600 dark:text-blue-400">Negotiation</p>
          </div>
          <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded border border-green-200 dark:border-green-800 text-center">
            <p className="text-2xl font-bold text-green-700 dark:text-green-300">{summary.contract}</p>
            <p className="text-xs text-green-600 dark:text-green-400">Contract</p>
          </div>
          <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded border border-amber-200 dark:border-amber-800 text-center">
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{summary.prospect}</p>
            <p className="text-xs text-amber-600 dark:text-amber-400">Prospect</p>
          </div>
          <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded border border-purple-200 dark:border-purple-800 text-center">
            <p className="text-2xl font-bold text-purple-700 dark:text-purple-300">{summary.customer}</p>
            <p className="text-xs text-purple-600 dark:text-purple-400">Customer</p>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded border text-center">
            <p className="text-2xl font-bold">{summary.lead}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">Lead</p>
          </div>
          <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded border text-center">
            <p className="text-2xl font-bold">{summary.inactive}</p>
            <p className="text-xs text-gray-600 dark:text-gray-400">Inactive</p>
          </div>
        </div>

        {/* Pipeline Stages */}
        <Tabs defaultValue="negotiation" className="w-full">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="negotiation">
              Negotiation ({summary.negotiation})
            </TabsTrigger>
            <TabsTrigger value="contract">
              Contract ({summary.contract})
            </TabsTrigger>
            <TabsTrigger value="prospect">
              Prospect ({summary.prospect})
            </TabsTrigger>
            <TabsTrigger value="customer">
              Customer ({summary.customer})
            </TabsTrigger>
            <TabsTrigger value="lead">
              Lead ({summary.lead})
            </TabsTrigger>
            <TabsTrigger value="inactive">
              Inactive ({summary.inactive})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="negotiation" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {buyersByStage.negotiation.map(renderBuyerCard)}
            </div>
          </TabsContent>
          <TabsContent value="contract" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {buyersByStage.contract.map(renderBuyerCard)}
            </div>
          </TabsContent>
          <TabsContent value="prospect" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {buyersByStage.prospect.map(renderBuyerCard)}
            </div>
          </TabsContent>
          <TabsContent value="customer" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {buyersByStage.customer.map(renderBuyerCard)}
            </div>
          </TabsContent>
          <TabsContent value="lead" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {buyersByStage.lead.map(renderBuyerCard)}
            </div>
          </TabsContent>
          <TabsContent value="inactive" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {buyersByStage.inactive.map(renderBuyerCard)}
            </div>
          </TabsContent>
        </Tabs>

        <Button 
          variant="outline" 
          className="w-full mt-4"
          onClick={() => router.push('/buyers')}
        >
          View All Buyers
        </Button>
      </CardContent>
    </Card>
  )
}
