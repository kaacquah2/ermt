import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export const dynamic = "force-dynamic"

export default function HRManagerDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">HR Manager Dashboard</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Approvals, role governance, and staffing risk signals.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-fuchsia-200 dark:border-fuchsia-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Leave approvals</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-fuchsia-200 dark:border-fuchsia-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Role change requests</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-fuchsia-200 dark:border-fuchsia-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Contract staffing risk</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Role governance</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-400">
            Review high-risk role assignments, enforce separation-of-duties, and ensure security level matches job scope.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Onboarding status</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-400">
            Monitor onboarding completion rates, pending documents, and device trust enrollment for privileged roles.
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

