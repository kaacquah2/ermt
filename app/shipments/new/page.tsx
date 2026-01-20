import { Suspense } from "react"
import NewShipmentClient from "./new-shipment-client"

export default function NewShipmentPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-600">Loading...</div>}>
      <NewShipmentClient />
    </Suspense>
  )
}
