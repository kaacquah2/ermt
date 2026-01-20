"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { EnhancedTable } from "@/components/enhanced-table"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { RefreshButton } from "@/components/action-buttons"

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
  status?: string | null
  certifications?: string[] | null
}

export default function ProducersPage() {
  const [producers, setProducers] = useState<Producer[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()
  const router = useRouter()

  const fetchProducers = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/producers")
      if (response.ok) {
        const data = await response.json()
        setProducers(data)
      } else {
        toast({
          title: "Error",
          description: "Failed to load producers",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching producers:", error)
      toast({
        title: "Error",
        description: "Failed to load producers",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProducers()
  }, [])

  const handleDelete = async (producerId: string) => {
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
        fetchProducers()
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
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Producers & Suppliers</h1>
            <p className="text-slate-600 mt-1">Manage local producers and their inventory</p>
          </div>
        </div>
        <div className="p-6 text-center text-slate-600">Loading producers...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Producers & Suppliers</h1>
          <p className="text-slate-600 mt-1">Manage local producers and their inventory</p>
        </div>
        <div className="flex gap-2">
          <RefreshButton onRefresh={fetchProducers} loading={loading} />
          <Button onClick={() => router.push("/producers/new")}>
            + Add Producer
          </Button>
        </div>
      </div>

      {producers.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <p className="text-slate-600 mb-4">No producers found</p>
          <Button onClick={() => router.push("/producers/new")}>
            Add Your First Producer
          </Button>
        </div>
      ) : (
        <>
          <EnhancedTable
            columns={[
              { header: "Name", accessor: "name", sortable: true },
              {
                header: "Commodity",
                accessor: "commodity",
                sortable: true,
                filterable: true,
              },
              { header: "Location", accessor: "location", render: (v) => v || "N/A", sortable: true },
              {
                header: "Capacity",
                accessor: "capacity",
                render: (v) => (v ? `${v} tonnes/mo` : "N/A"),
                sortable: true,
              },
              {
                header: "Rating",
                accessor: "rating",
                render: (v) => (v ? `⭐ ${Number(v).toFixed(1)}` : "N/A"),
                sortable: true,
              },
              {
                header: "Shipments",
                accessor: "totalShipments",
                render: (v) => v || 0,
                sortable: true,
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
                        router.push(`/producers/${id}`)
                      }}
                    >
                      View
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        router.push(`/producers/${id}/edit`)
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
            data={producers}
            searchable={true}
            searchPlaceholder="Search producers..."
            pagination={true}
            pageSize={10}
            onRowClick={(row) => router.push(`/producers/${row.id}`)}
          />

          {/* Certifications Overview */}
          {producers.some((p) => p.certifications && p.certifications.length > 0) && (
            <div className="bg-white rounded-lg border border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">Certifications</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {producers
                  .filter((p) => p.certifications && p.certifications.length > 0)
                  .map((producer) => (
                    <div key={producer.id} className="border border-slate-200 rounded-lg p-4">
                      <h4 className="font-medium text-slate-900 mb-2">{producer.name}</h4>
                      <div className="flex flex-wrap gap-2">
                        {producer.certifications?.map((cert, idx) => (
                          <span key={idx} className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded">
                            ✓ {cert}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
