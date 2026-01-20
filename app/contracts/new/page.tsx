import { Suspense } from "react"
import NewContractClient from "./new-contract-client"

export default function NewContractPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-600">Loading...</div>}>
      <NewContractClient />
    </Suspense>
  )
}
