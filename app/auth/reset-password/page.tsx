import { Suspense } from "react"
import ResetPasswordClient from "./reset-password-client"

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center p-6 text-slate-600">
          Loading...
        </div>
      }
    >
      <ResetPasswordClient />
    </Suspense>
  )
}
