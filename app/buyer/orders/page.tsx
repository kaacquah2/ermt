"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Table } from "@/components/table-component"
import { StatusBadge } from "@/components/status-badge"
import { useApi } from "@/hooks/use-api"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

interface Contract {
  id: string
  contractNumber: string
  producerId: string
  buyerId: string
  quantity: string
  unit: string
  commodity: string
  unitPrice?: string | null
  totalValue: string
  destination: string
  shipDate?: string | null
  deliveryDate?: string | null
  status: string
  paymentTerms?: string | null
}

interface Buyer {
  id: string
  userId?: string | null
  name: string
}

export default function BuyerOrdersPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()
  const [buyerId, setBuyerId] = useState<string | null>(null)

  // First, get the buyer ID from the user's session
  const {
    data: buyers,
    loading: buyersLoading,
    error: buyersError,
  } = useApi<Buyer[]>({
    url: "/api/buyers",
    enabled: !!session?.user?.id,
  })

  useEffect(() => {
    if (buyers && session?.user?.id) {
      // Find buyer associated with current user
      const buyer = buyers.find((b) => b.userId === session.user.id)
      if (buyer) {
        setBuyerId(buyer.id)
      }
    }
  }, [buyers, session?.user?.id])

  // Fetch contracts - filter by buyerId if available
  const {
    data: contracts,
    loading: contractsLoading,
    error: contractsError,
    refetch: refetchContracts,
  } = useApi<Contract[]>({
    url: "/api/contracts",
    enabled: true,
    refetchInterval: 30000, // Poll every 30 seconds
  })

  // Filter contracts for current buyer
  const buyerOrders = buyerId
    ? contracts?.filter((c) => c.buyerId === buyerId) || []
    : contracts || []

  const loading = buyersLoading || contractsLoading || !buyerId

  useEffect(() => {
    if (buyersError || contractsError) {
      toast({
        title: "Error",
        description: "Failed to load orders",
        variant: "destructive",
      })
    }
  }, [buyersError, contractsError, toast])

  if (loading && !buyerOrders.length) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">My Purchase Orders</h1>
          <p className="text-slate-600 mt-1">Track all your purchase orders and shipments</p>
        </div>
        <Skeleton className="h-64" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">My Purchase Orders</h1>
          <p className="text-slate-600 mt-1">Track all your purchase orders and shipments</p>
        </div>
        <Button onClick={() => refetchContracts()} variant="outline" disabled={contractsLoading}>
          {contractsLoading ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      {buyerOrders.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">No orders found</p>
          <p className="text-sm text-slate-500">Your purchase orders will appear here once contracts are created.</p>
        </div>
      ) : (
        <>
          <Table
            columns={[
              { header: "Order #", accessor: "contractNumber" },
              { header: "Commodity", accessor: "commodity" },
              {
                header: "Quantity",
                accessor: "quantity",
                render: (value: any) => {
                  // Find the row that matches this quantity value
                  const row = buyerOrders.find((o) => String(o.quantity) === String(value));
                  return row ? `${row.quantity || ""} ${row.unit || ""}` : String(value);
                },
              },
              {
                header: "Unit Price",
                accessor: "unitPrice",
                render: (v: any) => (v ? `$${Number(v).toLocaleString()}` : "N/A"),
              },
              {
                header: "Total Value",
                accessor: "totalValue",
                render: (v) => `$${Number(v).toLocaleString()}`,
              },
              { header: "Destination", accessor: "destination" },
              { header: "Status", accessor: "status", render: (v) => <StatusBadge status={v} /> },
            ]}
            data={buyerOrders}
          />

          {/* Order Details */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {buyerOrders.map((order) => (
              <div key={order.id} className="bg-white rounded-lg border border-slate-200 p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-slate-900">{order.contractNumber}</h3>
                    <p className="text-sm text-slate-600">{order.commodity}</p>
                  </div>
                  <StatusBadge status={order.status} />
                </div>

                <div className="space-y-2 text-sm mb-4">
                  <div className="grid grid-cols-2 gap-4">
                    {order.shipDate && (
                      <div>
                        <p className="text-slate-600">Ship Date</p>
                        <p className="font-medium text-slate-900">
                          {new Date(order.shipDate).toLocaleDateString()}
                        </p>
                      </div>
                    )}
                    {order.deliveryDate && (
                      <div>
                        <p className="text-slate-600">Delivery Date</p>
                        <p className="font-medium text-slate-900">
                          {new Date(order.deliveryDate).toLocaleDateString()}
                        </p>
                      </div>
                    )}
                    <div>
                      <p className="text-slate-600">Quantity</p>
                      <p className="font-medium text-slate-900">
                        {order.quantity} {order.unit || ""}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-slate-600">Total Value</p>
                      <p className="font-bold text-blue-600">${Number(order.totalValue).toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                {order.paymentTerms && (
                  <div className="border-t border-slate-200 pt-4">
                    <p className="text-xs text-slate-600 mb-3">Payment Terms</p>
                    <p className="font-medium text-slate-900 text-sm">{order.paymentTerms}</p>
                  </div>
                )}

                <div className="border-t border-slate-200 pt-4 mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/contracts/${order.id}`)}
                    className="w-full"
                  >
                    View Details
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
