"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { StatusBadge } from "@/components/status-badge"
import { KYCStatusDialog } from "@/components/kyc-status-dialog"
import { Breadcrumb } from "@/components/breadcrumb"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useSession } from "next-auth/react"
import { hasPermission } from "@/lib/rbac"

interface Buyer {
  id: string
  name: string
  email: string
  phone?: string | null
  country: string
  city?: string | null
  address?: string | null
  rating?: string | null
  totalOrders?: number | null
  totalSpent?: string | null
  paymentTerms?: string | null
  creditLimit?: string | null
  status?: string | null
  kycStatus?: string | null
  notes?: string | null
  createdAt: string
  updatedAt: string
}

export default function BuyerDetailPage() {
  const params = useParams()
  const router = useRouter()
  const buyerId = params.id as string
  const [buyer, setBuyer] = useState<Buyer | null>(null)
  const [loading, setLoading] = useState(true)
  const [kycDialogOpen, setKycDialogOpen] = useState(false)
  const { toast } = useToast()
  const { data: session } = useSession()
  const userRole = (session?.user?.role || "producer") as any
  const canManageKYC = hasPermission(userRole, "manage-kyc")

  useEffect(() => {
    const fetchBuyer = async () => {
      try {
        setLoading(true)
        const response = await fetch(`/api/buyers/${buyerId}`)
        if (response.ok) {
          const data = await response.json()
          setBuyer(data)
        } else {
          toast({
            title: "Error",
            description: "Failed to load buyer",
            variant: "destructive",
          })
        }
      } catch (error) {
        console.error("Error fetching buyer:", error)
        toast({
          title: "Error",
          description: "Failed to load buyer",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    if (buyerId) {
      fetchBuyer()
    }
  }, [buyerId, toast])

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this buyer?")) return

    try {
      const response = await fetch(`/api/buyers/${buyerId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Buyer deleted successfully",
        })
        router.push("/buyers")
      } else {
        toast({
          title: "Error",
          description: "Failed to delete buyer",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error deleting buyer:", error)
      toast({
        title: "Error",
        description: "Failed to delete buyer",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="p-6 text-center text-slate-600">Loading buyer...</div>
      </div>
    )
  }

  if (!buyer) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">Buyer not found</p>
          <Button onClick={() => router.push("/buyers")}>
            Back to Buyers
          </Button>
        </div>
      </div>
    )
  }

  const fetchBuyerData = async () => {
    try {
      const response = await fetch(`/api/buyers/${buyerId}`)
      if (response.ok) {
        const data = await response.json()
        setBuyer(data)
      }
    } catch (error) {
      console.error("Error fetching buyer:", error)
    }
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Buyers", href: "/buyers" },
          { label: buyer.name },
        ]}
      />

      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">{buyer.name}</h1>
          <p className="text-slate-600 mt-1">Buyer Details</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canManageKYC && (
            <Button variant="outline" onClick={() => setKycDialogOpen(true)}>
              Manage KYC
            </Button>
          )}
          <Button onClick={() => router.push(`/buyers/${buyerId}/edit`)}>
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
              <CardTitle>Buyer Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-600">Status</p>
                  <StatusBadge status={buyer.status || "active"} />
                </div>
                <div>
                  <p className="text-sm text-slate-600">KYC Status</p>
                  <StatusBadge status={buyer.kycStatus || "pending"} />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Email</p>
                  <p className="font-medium">{buyer.email}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Phone</p>
                  <p className="font-medium">{buyer.phone || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Country</p>
                  <p className="font-medium">{buyer.country}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">City</p>
                  <p className="font-medium">{buyer.city || "N/A"}</p>
                </div>
                {buyer.address && (
                  <div className="col-span-2">
                    <p className="text-sm text-slate-600">Address</p>
                    <p className="font-medium">{buyer.address}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm text-slate-600">Rating</p>
                  <p className="font-medium">
                    {buyer.rating ? `⭐ ${Number(buyer.rating).toFixed(1)}` : "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Total Orders</p>
                  <p className="font-medium">{buyer.totalOrders || 0}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Total Spent</p>
                  <p className="font-medium">
                    {buyer.totalSpent ? `$${Number(buyer.totalSpent).toLocaleString()}` : "$0"}
                  </p>
                </div>
                {buyer.paymentTerms && (
                  <div>
                    <p className="text-sm text-slate-600">Payment Terms</p>
                    <p className="font-medium">{buyer.paymentTerms}</p>
                  </div>
                )}
                {buyer.creditLimit && (
                  <div>
                    <p className="text-sm text-slate-600">Credit Limit</p>
                    <p className="font-medium">
                      ${Number(buyer.creditLimit).toLocaleString()}
                    </p>
                  </div>
                )}
              </div>
              {buyer.notes && (
                <div className="pt-4 border-t">
                  <p className="text-sm text-slate-600 mb-2">Notes</p>
                  <p className="text-slate-900">{buyer.notes}</p>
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
                  {new Date(buyer.createdAt).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-slate-600">Last Updated</p>
                <p className="font-medium">
                  {new Date(buyer.updatedAt).toLocaleString()}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {buyer && (
        <KYCStatusDialog
          open={kycDialogOpen}
          onOpenChange={setKycDialogOpen}
          buyerId={buyerId}
          currentStatus={buyer.kycStatus || "pending"}
          onSuccess={fetchBuyerData}
        />
      )}
    </div>
  )
}
