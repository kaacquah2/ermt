import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export const dynamic = "force-dynamic"

export default function HROfficerDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">HR Dashboard</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Daily queue for onboarding, leave processing, and staff documentation.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-rose-200 dark:border-rose-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">New starters</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-rose-200 dark:border-rose-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Leave requests</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-rose-200 dark:border-rose-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Role assignments</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-rose-200 dark:border-rose-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Contracts expiring</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Onboarding checklist</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-400">
            Track background checks, contract signatures, device enrollment, and mandatory policy acknowledgements.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Role assignment prep</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-400">
            Prepare role/department requests for manager approval and system provisioning (dual-control where required).
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

