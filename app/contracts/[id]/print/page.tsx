"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import { PrintView } from "@/components/print-view"
import { Card, CardContent } from "@/components/ui/card"
import { LoadingSkeleton } from "@/components/loading-skeleton"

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
}

export default function PrintContractPage() {
  const params = useParams()
  const contractId = params.id as string
  const [contract, setContract] = useState<Contract | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchContract = async () => {
      try {
        const response = await fetch(`/api/contracts/${contractId}`)
        if (response.ok) {
          const data = await response.json()
          setContract(data)
        }
      } catch (error) {
        console.error("Error fetching contract:", error)
      } finally {
        setLoading(false)
      }
    }

    if (contractId) {
      fetchContract()
    }
  }, [contractId])

  if (loading) {
    return <LoadingSkeleton.DetailPageSkeleton />
  }

  if (!contract) {
    return <div>Contract not found</div>
  }

  return (
    <PrintView title={`Contract ${contract.contractNumber}`}>
      <div className="space-y-6">
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-600 mb-1">Contract Number</p>
                <p className="font-semibold">{contract.contractNumber}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600 mb-1">Status</p>
                <p className="font-semibold capitalize">{contract.status}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600 mb-1">Commodity</p>
                <p className="font-semibold">{contract.commodity}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600 mb-1">Quantity</p>
                <p className="font-semibold">
                  {contract.quantity} {contract.unit}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 mb-1">Unit Price</p>
                <p className="font-semibold">
                  {contract.currency} {contract.unitPrice}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 mb-1">Total Value</p>
                <p className="font-semibold">
                  {contract.currency} {contract.totalValue}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600 mb-1">Origin</p>
                <p className="font-semibold">{contract.origin}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600 mb-1">Destination</p>
                <p className="font-semibold">{contract.destination}</p>
              </div>
              {contract.shipDate && (
                <div>
                  <p className="text-sm text-slate-600 mb-1">Ship Date</p>
                  <p className="font-semibold">
                    {new Date(contract.shipDate).toLocaleDateString()}
                  </p>
                </div>
              )}
              {contract.deliveryDate && (
                <div>
                  <p className="text-sm text-slate-600 mb-1">Delivery Date</p>
                  <p className="font-semibold">
                    {new Date(contract.deliveryDate).toLocaleDateString()}
                  </p>
                </div>
              )}
              {contract.paymentTerms && (
                <div>
                  <p className="text-sm text-slate-600 mb-1">Payment Terms</p>
                  <p className="font-semibold">{contract.paymentTerms}</p>
                </div>
              )}
              {contract.incoterms && (
                <div>
                  <p className="text-sm text-slate-600 mb-1">Incoterms</p>
                  <p className="font-semibold">{contract.incoterms}</p>
                </div>
              )}
            </div>
            {contract.notes && (
              <div className="pt-4 border-t">
                <p className="text-sm text-slate-600 mb-1">Notes</p>
                <p className="text-sm">{contract.notes}</p>
              </div>
            )}
            <div className="pt-4 border-t text-xs text-slate-500">
              <p>Created: {new Date(contract.createdAt).toLocaleString()}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </PrintView>
  )
}
