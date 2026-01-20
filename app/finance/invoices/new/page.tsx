import { Suspense } from "react"
import NewInvoiceClient from "./new-invoice-client"

export default function NewInvoicePage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-600">Loading...</div>}>
      <NewInvoiceClient />
    </Suspense>
  )
}
