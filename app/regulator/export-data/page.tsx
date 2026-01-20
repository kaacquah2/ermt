"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { useToast } from "@/hooks/use-toast"
import { EnhancedTable } from "@/components/enhanced-table"
import { StatusBadge } from "@/components/status-badge"
import { FileText, Package, Ship, Eye, Download } from "lucide-react"
import { Badge } from "@/components/ui/badge"

interface Contract {
  id: string
  contractNumber: string
  commodity: string
  quantity: number
  unit: string
  totalValue: number
  origin: string
  destination: string
  status: string
  createdAt: string
  buyerName?: string
  producerName?: string
}

interface Shipment {
  id: string
  shipmentNumber: string
  contractId: string
  contractNumber: string
  commodity: string
  quantity: number
  unit: string
  origin: string
  destination: string
  status: string
  estimatedArrival?: string
  createdAt: string
}

interface Document {
  id: string
  documentNumber: string | null
  title: string | null
  type: string
  contractId: string | null
  contractNumber: string | null
  status: string
  verifiedBy: string | null
  verifiedAt: string | null
  createdAt: string
}

export default function RegulatorExportDataPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()
  const [contracts, setContracts] = useState<Contract[]>([])
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState("contracts")

  useEffect(() => {
    // Check if user is a regulator
    // Canonical enterprise roles (see `lib/roles.ts`)
    if (session?.user?.role !== 'Compliance Manager') {
      router.push('/dashboard')
      return
    }

    const fetchData = async () => {
      try {
        setLoading(true)
        
        const [contractsRes, shipmentsRes, documentsRes] = await Promise.all([
          fetch("/api/contracts"),
          fetch("/api/shipments"),
          fetch("/api/documents"),
        ])

        if (contractsRes.ok) {
          const contractsData = await contractsRes.json()
          // API returns array directly or wrapped in data property
          setContracts(Array.isArray(contractsData) ? contractsData : contractsData.contracts || contractsData.data || [])
        }

        if (shipmentsRes.ok) {
          const shipmentsData = await shipmentsRes.json()
          // API returns array directly or wrapped in data property
          setShipments(Array.isArray(shipmentsData) ? shipmentsData : shipmentsData.shipments || shipmentsData.data || [])
        }

        if (documentsRes.ok) {
          const documentsData = await documentsRes.json()
          // API returns array directly or wrapped in data property
          setDocuments(Array.isArray(documentsData) ? documentsData : documentsData.documents || documentsData.data || [])
        }
      } catch (error) {
        console.error("Error fetching export data:", error)
        setError("Failed to load export data")
        toast({
          title: "Error",
          description: "Failed to load export data",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [session, router, toast])

  const handleViewContract = (id: string) => {
    router.push(`/contracts/${id}`)
  }

  const handleViewShipment = (id: string) => {
    router.push(`/shipments/${id}`)
  }

  const handleDownloadDocument = async (documentId: string) => {
    try {
      const response = await fetch(`/api/documents/${documentId}/download`)
      if (!response.ok) throw new Error("Failed to download")
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `document-${documentId}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to download document",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Export Data View
          </h1>
          <p className="text-slate-600 dark:text-slate-400">Loading export data...</p>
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
            Export Data View
          </h1>
        </div>
        <ErrorState title="Failed to load export data" description={error} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Export Data View
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            {session?.user?.name || "Regulator"} • Read-only access to export data for regulatory oversight
          </p>
        </div>
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
          <p className="text-sm text-blue-800 dark:text-blue-200">
            <strong>Read-Only Mode:</strong> You have view-only access to export data. All actions are logged for audit purposes.
          </p>
        </div>
      </div>

      {/* Data Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="contracts" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Contracts ({contracts.length})
          </TabsTrigger>
          <TabsTrigger value="shipments" className="flex items-center gap-2">
            <Ship className="h-4 w-4" />
            Shipments ({shipments.length})
          </TabsTrigger>
          <TabsTrigger value="documents" className="flex items-center gap-2">
            <Package className="h-4 w-4" />
            Documents ({documents.length})
          </TabsTrigger>
        </TabsList>

        {/* Contracts Tab */}
        <TabsContent value="contracts" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Export Contracts</CardTitle>
            </CardHeader>
            <CardContent>
              <EnhancedTable
                columns={[
                  { header: "Contract #", accessor: "contractNumber", sortable: true },
                  { header: "Commodity", accessor: "commodity", sortable: true, filterable: true },
                  {
                    header: "Quantity",
                    accessor: "quantity",
                    render: (v, row) => `${v} ${row.unit}`,
                    sortable: true,
                  },
                  {
                    header: "Value",
                    accessor: "totalValue",
                    render: (v) => `$${Number(v).toLocaleString()}`,
                    sortable: true,
                  },
                  { header: "Origin", accessor: "origin", sortable: true, filterable: true },
                  { header: "Destination", accessor: "destination", sortable: true, filterable: true },
                  {
                    header: "Status",
                    accessor: "status",
                    render: (v) => <StatusBadge status={v} />,
                    sortable: true,
                    filterable: true,
                    filterType: "select",
                    filterOptions: [
                      { label: "Draft", value: "draft" },
                      { label: "Pending", value: "pending" },
                      { label: "Active", value: "active" },
                      { label: "Shipped", value: "shipped" },
                      { label: "Completed", value: "completed" },
                    ],
                  },
                  {
                    header: "Created",
                    accessor: "createdAt",
                    render: (v) => new Date(v).toLocaleDateString(),
                    sortable: true,
                  },
                  {
                    header: "Actions",
                    accessor: "id",
                    render: (v) => (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleViewContract(v)}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                    ),
                    sortable: false,
                  },
                ]}
                data={contracts}
                searchable={true}
                searchPlaceholder="Search contracts..."
                pagination={true}
                pageSize={10}
                onRowClick={(row) => handleViewContract(row.id)}
                exportFilename="regulator-contracts"
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Shipments Tab */}
        <TabsContent value="shipments" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Export Shipments</CardTitle>
            </CardHeader>
            <CardContent>
              <EnhancedTable
                columns={[
                  { header: "Shipment #", accessor: "shipmentNumber", sortable: true },
                  {
                    header: "Contract",
                    accessor: "contractNumber",
                    render: (v, row) => (
                      <Button
                        variant="link"
                        className="p-0 h-auto"
                        onClick={() => handleViewContract(row.contractId)}
                      >
                        {v}
                      </Button>
                    ),
                    sortable: true,
                  },
                  { header: "Commodity", accessor: "commodity", sortable: true, filterable: true },
                  {
                    header: "Quantity",
                    accessor: "quantity",
                    render: (v, row) => `${v} ${row.unit}`,
                    sortable: true,
                  },
                  { header: "Origin", accessor: "origin", sortable: true, filterable: true },
                  { header: "Destination", accessor: "destination", sortable: true, filterable: true },
                  {
                    header: "Status",
                    accessor: "status",
                    render: (v) => <StatusBadge status={v} />,
                    sortable: true,
                    filterable: true,
                    filterType: "select",
                    filterOptions: [
                      { label: "Pending", value: "pending" },
                      { label: "Loaded", value: "loaded" },
                      { label: "In Transit", value: "in-transit" },
                      { label: "Customs", value: "customs-clearance" },
                      { label: "Delivered", value: "delivered" },
                    ],
                  },
                  {
                    header: "ETA",
                    accessor: "estimatedArrival",
                    render: (v) => (v ? new Date(v).toLocaleDateString() : "N/A"),
                    sortable: true,
                  },
                  {
                    header: "Actions",
                    accessor: "id",
                    render: (v) => (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleViewShipment(v)}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                    ),
                    sortable: false,
                  },
                ]}
                data={shipments}
                searchable={true}
                searchPlaceholder="Search shipments..."
                pagination={true}
                pageSize={10}
                onRowClick={(row) => handleViewShipment(row.id)}
                exportFilename="regulator-shipments"
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Export Documents</CardTitle>
            </CardHeader>
            <CardContent>
              <EnhancedTable
                columns={[
                  {
                    header: "Document #",
                    accessor: "documentNumber",
                    render: (v, row) => v || row.id.slice(0, 8),
                    sortable: true,
                  },
                  {
                    header: "Title",
                    accessor: "title",
                    render: (v) => v || "N/A",
                    sortable: true,
                  },
                  {
                    header: "Type",
                    accessor: "type",
                    render: (v) => (
                      <Badge variant="outline">
                        {v.replace(/-/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())}
                      </Badge>
                    ),
                    sortable: true,
                    filterable: true,
                  },
                  {
                    header: "Contract",
                    accessor: "contractNumber",
                    render: (v, row) => {
                      if (!v) return <span className="text-slate-400">N/A</span>
                      return (
                        <Button
                          variant="link"
                          className="p-0 h-auto"
                          onClick={() => handleViewContract(row.contractId!)}
                        >
                          {v}
                        </Button>
                      )
                    },
                    sortable: true,
                  },
                  {
                    header: "Status",
                    accessor: "status",
                    render: (v) => <StatusBadge status={v} />,
                    sortable: true,
                    filterable: true,
                    filterType: "select",
                    filterOptions: [
                      { label: "Draft", value: "draft" },
                      { label: "Pending", value: "pending" },
                      { label: "Verified", value: "verified" },
                      { label: "Rejected", value: "rejected" },
                    ],
                  },
                  {
                    header: "Verified",
                    accessor: "verifiedAt",
                    render: (v) => (v ? new Date(v).toLocaleDateString() : "N/A"),
                    sortable: true,
                  },
                  {
                    header: "Created",
                    accessor: "createdAt",
                    render: (v) => new Date(v).toLocaleDateString(),
                    sortable: true,
                  },
                  {
                    header: "Actions",
                    accessor: "id",
                    render: (v) => (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownloadDocument(v)}
                      >
                        <Download className="h-4 w-4 mr-1" />
                        Download
                      </Button>
                    ),
                    sortable: false,
                  },
                ]}
                data={documents}
                searchable={true}
                searchPlaceholder="Search documents..."
                pagination={true}
                pageSize={10}
                exportFilename="regulator-documents"
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
