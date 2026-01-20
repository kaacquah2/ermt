import { Suspense } from "react"
import NewPaymentClient from "./new-payment-client"

export default function NewPaymentPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-600">Loading...</div>}>
      <NewPaymentClient />
    </Suspense>
  )
}
