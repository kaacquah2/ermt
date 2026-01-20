import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export const dynamic = "force-dynamic"

export default function OperationsManagerDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Operations Control Tower</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Export pipeline, bottlenecks, approvals, and SLA-risk indicators.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-teal-200 dark:border-teal-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Jobs in progress</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-teal-200 dark:border-teal-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Blocked steps</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-teal-200 dark:border-teal-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Approval queue</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-amber-200 dark:border-amber-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Delay risk</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Export pipeline</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-400">
            Multi-step export workflow view: registration → contract validation → permits → customs → port clearance → release.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Inventory readiness</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-400">
            Warehouse capacity, intake throughput, batch availability, and shortage alerts by commodity.
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

