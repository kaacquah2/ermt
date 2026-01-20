import { Suspense } from "react"
import ActivateAccountClient from "./activate-client"

export default function ActivateAccountPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center p-6 text-slate-600">
          Loading...
        </div>
      }
    >
      <ActivateAccountClient />
    </Suspense>
  )
}
