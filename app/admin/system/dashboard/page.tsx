import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export const dynamic = "force-dynamic"

export default function SystemAdminDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Admin Dashboard</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Provisioning queue, session hygiene, and configuration integrity.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-indigo-200 dark:border-indigo-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pending access requests</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-indigo-200 dark:border-indigo-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Active sessions</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
        <Card className="border-indigo-200 dark:border-indigo-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Password reset required</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">—</CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Session monitoring</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-400">
            View sessions, revoke devices, and enforce idle timeout policies for privileged roles.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Configuration changes</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 dark:text-slate-400">
            Track system setting updates and validate integration credentials with step-up authentication when required.
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

