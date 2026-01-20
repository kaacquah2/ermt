"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface Producer {
  id: string
  name: string
  email: string
  phone?: string | null
  location?: string | null
  city?: string | null
  country?: string | null
  commodity: string
  capacity?: string | null
  rating?: string | null
  totalShipments?: number | null
  kycStatus?: string | null
  certifications?: string[] | null
  bankDetails?: {
    accountName?: string
    accountNumber?: string
    bankName?: string
    swiftCode?: string
  } | null
  status?: string | null
  notes?: string | null
  createdAt: string
  updatedAt: string
}

export default function ProducerDetailPage() {
  const params = useParams()
  const router = useRouter()
  const producerId = params.id as string
  const [producer, setProducer] = useState<Producer | null>(null)
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    const fetchProducer = async () => {
      try {
        setLoading(true)
        const response = await fetch(`/api/producers/${producerId}`)
        if (response.ok) {
          const data = await response.json()
          setProducer(data)
        } else {
          toast({
            title: "Error",
            description: "Failed to load producer",
            variant: "destructive",
          })
        }
      } catch (error) {
        console.error("Error fetching producer:", error)
        toast({
          title: "Error",
          description: "Failed to load producer",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    if (producerId) {
      fetchProducer()
    }
  }, [producerId, toast])

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this producer?")) return

    try {
      const response = await fetch(`/api/producers/${producerId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Producer deleted successfully",
        })
        router.push("/producers")
      } else {
        toast({
          title: "Error",
          description: "Failed to delete producer",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error deleting producer:", error)
      toast({
        title: "Error",
        description: "Failed to delete producer",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="p-6 text-center text-slate-600">Loading producer...</div>
      </div>
    )
  }

  if (!producer) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">Producer not found</p>
          <Button onClick={() => router.push("/producers")}>
            Back to Producers
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <Button variant="outline" onClick={() => router.push("/producers")}>
            ← Back
          </Button>
          <h1 className="text-3xl font-bold text-slate-900 mt-4">{producer.name}</h1>
          <p className="text-slate-600 mt-1">Producer Details</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => router.push(`/producers/${producerId}/edit`)}>
            Edit
          </Button>
          <Button variant="destructive" onClick={handleDelete}>
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Details */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Producer Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-600">Status</p>
                  <StatusBadge status={producer.status || "active"} />
                </div>
                <div>
                  <p className="text-sm text-slate-600">KYC Status</p>
                  <StatusBadge status={producer.kycStatus || "pending"} />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Email</p>
                  <p className="font-medium">{producer.email}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Phone</p>
                  <p className="font-medium">{producer.phone || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Commodity</p>
                  <p className="font-medium">{producer.commodity}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Capacity</p>
                  <p className="font-medium">
                    {producer.capacity ? `${producer.capacity} tonnes/mo` : "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Rating</p>
                  <p className="font-medium">
                    {producer.rating ? `⭐ ${Number(producer.rating).toFixed(1)}` : "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Total Shipments</p>
                  <p className="font-medium">{producer.totalShipments || 0}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Location</p>
                  <p className="font-medium">{producer.location || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">City</p>
                  <p className="font-medium">{producer.city || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Country</p>
                  <p className="font-medium">{producer.country || "N/A"}</p>
                </div>
              </div>
              {producer.certifications && producer.certifications.length > 0 && (
                <div className="pt-4 border-t">
                  <p className="text-sm text-slate-600 mb-2">Certifications</p>
                  <div className="flex flex-wrap gap-2">
                    {producer.certifications.map((cert, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded"
                      >
                        ✓ {cert}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {producer.bankDetails && (
                <div className="pt-4 border-t">
                  <p className="text-sm font-semibold text-slate-900 mb-2">Bank Details</p>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    {producer.bankDetails.accountName && (
                      <div>
                        <p className="text-slate-600">Account Name</p>
                        <p className="font-medium">{producer.bankDetails.accountName}</p>
                      </div>
                    )}
                    {producer.bankDetails.accountNumber && (
                      <div>
                        <p className="text-slate-600">Account Number</p>
                        <p className="font-medium">{producer.bankDetails.accountNumber}</p>
                      </div>
                    )}
                    {producer.bankDetails.bankName && (
                      <div>
                        <p className="text-slate-600">Bank Name</p>
                        <p className="font-medium">{producer.bankDetails.bankName}</p>
                      </div>
                    )}
                    {producer.bankDetails.swiftCode && (
                      <div>
                        <p className="text-slate-600">SWIFT Code</p>
                        <p className="font-medium">{producer.bankDetails.swiftCode}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
              {producer.notes && (
                <div className="pt-4 border-t">
                  <p className="text-sm text-slate-600 mb-2">Notes</p>
                  <p className="text-slate-900">{producer.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>
                <p className="text-slate-600">Created</p>
                <p className="font-medium">
                  {new Date(producer.createdAt).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-slate-600">Last Updated</p>
                <p className="font-medium">
                  {new Date(producer.updatedAt).toLocaleString()}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
