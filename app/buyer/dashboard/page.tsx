"use client"

import { StatCard } from "@/components/stat-card"
import { Table } from "@/components/table-component"
import { StatusBadge } from "@/components/status-badge"
import { useState, useEffect } from "react"

interface Contract {
  id: string
  contractNumber: string
  producer: string
  commodity: string
  quantity: string
  totalValue: string
  status: string
}

export default function BuyerDashboard() {
  const [contracts, setContracts] = useState<Contract[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Fetch buyer's contracts
    fetch('/api/contracts?buyer=true')
      .then((res) => res.json())
      .then((data) => {
        setContracts(data)
        setLoading(false)
      })
      .catch((err) => {
        console.error('Error fetching contracts:', err)
        setLoading(false)
      })
  }, [])

  if (loading) {
    return <div className="p-6">Loading...</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Buyer Dashboard</h1>
        <p className="text-slate-600">Track your orders and shipments</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          label="Active Orders"
          value={contracts.filter((c) => c.status === "active").length}
          icon="📦"
          color="blue"
        />
        <StatCard
          label="Total Orders"
          value={contracts.length}
          icon="📋"
          color="green"
        />
        <StatCard
          label="In Transit"
          value={0}
          icon="🚢"
          color="amber"
        />
        <StatCard
          label="Total Spent"
          value={`$${contracts.reduce((sum, c) => sum + parseFloat(c.totalValue || "0"), 0).toLocaleString()}`}
          icon="💰"
          color="green"
        />
      </div>

      {/* Recent Orders */}
      <Table
        title="My Orders"
        columns={[
          { header: "Contract #", accessor: "contractNumber" },
          { header: "Producer", accessor: "producer" },
          { header: "Commodity", accessor: "commodity" },
          { header: "Quantity", accessor: "quantity" },
          { header: "Value", accessor: "totalValue", render: (v) => `$${parseFloat(v || "0").toLocaleString()}` },
          { header: "Status", accessor: "status", render: (v) => <StatusBadge status={v} /> },
        ]}
        data={contracts}
      />
    </div>
  )
}
