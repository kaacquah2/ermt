import Link from "next/link"

export default function SuperAdminRolesPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Role Management</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">Manage role permissions and access governance</p>
      </div>

      <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-950">
        <p className="text-sm text-slate-700 dark:text-slate-300">
          Role management UI is currently available under the Admin permissions page.
        </p>
        <div className="mt-3">
          <Link
            href="/admin/permissions"
            className="inline-flex items-center rounded-md border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-900"
          >
            Open permissions
          </Link>
        </div>
      </div>
    </div>
  )
}

