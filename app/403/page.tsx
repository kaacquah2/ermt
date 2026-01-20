import { Suspense } from "react"

import ForbiddenClient from "./forbidden-client"

export const dynamic = "force-dynamic"

export default function ForbiddenPage() {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-lg w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-sm">
        <div className="text-sm font-semibold text-red-600">403</div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">Access denied</h1>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Your account is not authorized to access this area. If you believe this is an error, contact your System
          Administrator.
        </p>
        <div className="mt-6">
          <Suspense fallback={null}>
            <ForbiddenClient />
          </Suspense>
        </div>
      </div>
    </div>
  )
}

