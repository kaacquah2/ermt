import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export const dynamic = "force-dynamic"

export default function ComplianceOfficerDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Compliance Dashboard</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Permit approvals, risk flags, and regulatory submission readiness.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-violet-200 dark:border-violet-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pending permits</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-violet-200 dark:border-violet-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Risk flags</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-violet-200 dark:border-violet-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Audit trail events</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-violet-200 dark:border-violet-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Submissions due</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Permit workflow</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-400">
            Approve/reject permits with step-up authentication for high-risk actions and full audit logging.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Regulatory submissions</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-400">
            Track submission status to Customs / Minerals Commission / Forestry Commission / BoG workflows.
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

