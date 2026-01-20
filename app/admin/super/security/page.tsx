import Link from "next/link"

export default function SuperAdminSecurityPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Security Center</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">Password policy, sessions, and security operations</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/admin/security/password-policy"
          className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900"
        >
          <div className="font-medium">Password policy</div>
          <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">Configure expiry, complexity, and reset rules</div>
        </Link>

        <Link
          href="/admin/security/sessions"
          className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900"
        >
          <div className="font-medium">Session monitor</div>
          <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">View active sessions and revoke access</div>
        </Link>
      </div>
    </div>
  )
}

