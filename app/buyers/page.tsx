"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { RefreshButton } from "@/components/action-buttons"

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
  status?: string | null
  kycStatus?: string | null
}

export default function BuyersPage() {
  const [buyers, setBuyers] = useState<Buyer[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()
  const router = useRouter()

  const fetchBuyers = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/buyers")
      if (response.ok) {
        const data = await response.json()
        setBuyers(data)
      } else {
        toast({
          title: "Error",
          description: "Failed to load buyers",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching buyers:", error)
      toast({
        title: "Error",
        description: "Failed to load buyers",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBuyers()
  }, [])

  // Auto-refresh every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchBuyers()
    }, 60000)
    return () => clearInterval(interval)
  }, [])

  const handleDelete = async (buyerId: string) => {
    if (!confirm("Are you sure you want to delete this buyer?")) return

    // Optimistic update - remove from UI immediately
    const buyerToDelete = buyers.find((b) => b.id === buyerId)
    setBuyers((prev) => prev.filter((b) => b.id !== buyerId))

    try {
      const response = await fetch(`/api/buyers/${buyerId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({
          title: "Success",
          description: "Buyer deleted successfully",
        })
        // Refetch to ensure consistency
        fetchBuyers()
      } else {
        // Rollback on error
        if (buyerToDelete) {
          setBuyers((prev) => [...prev, buyerToDelete].sort((a, b) => 
            a.name.localeCompare(b.name)
          ))
        }
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to delete buyer",
          variant: "destructive",
        })
      }
    } catch (error) {
      // Rollback on error
      if (buyerToDelete) {
        setBuyers((prev) => [...prev, buyerToDelete].sort((a, b) => 
          a.name.localeCompare(b.name)
        ))
      }
      console.error("Error deleting buyer:", error)
      toast({
        title: "Error",
        description: "Failed to delete buyer. Please try again.",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Buyers</h1>
            <p className="text-slate-600 mt-1">Manage foreign buyers and their orders</p>
          </div>
        </div>
        <div className="p-6 text-center text-slate-600">Loading buyers...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Buyers</h1>
          <p className="text-slate-600 mt-1">Manage foreign buyers and their orders</p>
        </div>
        <div className="flex gap-2">
          <RefreshButton onRefresh={fetchBuyers} loading={loading} />
          <Button onClick={() => router.push("/buyers/new")}>
            + Add Buyer
          </Button>
        </div>
      </div>

      {buyers.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">No buyers found</p>
          <Button onClick={() => router.push("/buyers/new")}>
            Add Your First Buyer
          </Button>
        </div>
      ) : (
        <EnhancedTable
          columns={[
            { header: "Name", accessor: "name", sortable: true },
            { header: "Email", accessor: "email", sortable: true },
            {
              header: "Country",
              accessor: "country",
              sortable: true,
              filterable: true,
            },
            { header: "City", accessor: "city", render: (v) => v || "N/A", sortable: true },
            {
              header: "Rating",
              accessor: "rating",
              render: (v) => (v ? `⭐ ${Number(v).toFixed(1)}` : "N/A"),
              sortable: true,
            },
            {
              header: "Total Orders",
              accessor: "totalOrders",
              render: (v) => v || 0,
              sortable: true,
            },
            {
              header: "Total Spent",
              accessor: "totalSpent",
              render: (v) => (v ? `$${Number(v).toLocaleString()}` : "$0"),
              sortable: true,
            },
            {
              header: "KYC Status",
              accessor: "kycStatus",
              render: (v) => <StatusBadge status={v || "pending"} />,
              sortable: true,
              filterable: true,
              filterType: "select",
              filterOptions: [
                { label: "Pending", value: "pending" },
                { label: "Approved", value: "approved" },
                { label: "Rejected", value: "rejected" },
              ],
            },
            {
              header: "Status",
              accessor: "status",
              render: (v) => <StatusBadge status={v || "active"} />,
              sortable: true,
              filterable: true,
              filterType: "select",
              filterOptions: [
                { label: "Active", value: "active" },
                { label: "Inactive", value: "inactive" },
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
                      router.push(`/buyers/${id}`)
                    }}
                  >
                    View
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      router.push(`/buyers/${id}/edit`)
                    }}
                  >
                    Edit
                  </Button>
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
                </div>
              ),
            },
          ]}
          data={buyers}
          searchable={true}
          searchPlaceholder="Search buyers..."
          pagination={true}
          pageSize={10}
          onRowClick={(row) => router.push(`/buyers/${row.id}`)}
        />
      )}
    </div>
  )
}
