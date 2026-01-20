"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { useToast } from "@/hooks/use-toast"
import { ExportPermitApproval } from "@/components/compliance/export-permit-approval"
import { CertificateVerificationWorkflow } from "@/components/compliance/certificate-verification-workflow"
import { RegulatorInterface } from "@/components/compliance/regulator-interface"
import { RegulatorCertificateApproval } from "@/components/compliance/regulator-certificate-approval"
import { Shield, FileCheck, CheckCircle2 } from "lucide-react"

export default function ComplianceDashboard() {
  const [permitsData, setPermitsData] = useState<any>(null)
  const [certificatesData, setCertificatesData] = useState<any>(null)
  const [regulatorPermitsData, setRegulatorPermitsData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { data: session } = useSession()
  const router = useRouter()
  const { toast } = useToast()

  // Canonical enterprise roles (see `lib/roles.ts`)
  const isRegulator = session?.user?.role === 'Compliance Manager'
  const isComplianceOfficer = session?.user?.role === 'Compliance Officer'

  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)

      if (isRegulator) {
        // Fetch regulator permits and certificates
        const [regulatorPermitsResponse, regulatorCertificatesResponse] = await Promise.all([
          fetch("/api/compliance/regulator-permits"),
          fetch("/api/compliance/certificates"),
        ])

        if (regulatorPermitsResponse.ok) {
          const regulatorData = await regulatorPermitsResponse.json()
          setRegulatorPermitsData(regulatorData)
        }

        if (regulatorCertificatesResponse.ok) {
          const certificates = await regulatorCertificatesResponse.json()
          setCertificatesData(certificates)
        }
      } else if (isComplianceOfficer) {
        // Fetch compliance officer data
        const [permitsResponse, certificatesResponse] = await Promise.all([
          fetch("/api/compliance/permits"),
          fetch("/api/compliance/certificates"),
        ])

        if (permitsResponse.ok) {
          const permits = await permitsResponse.json()
          setPermitsData(permits)
        }

        if (certificatesResponse.ok) {
          const certificates = await certificatesResponse.json()
          setCertificatesData(certificates)
        }
      }
    } catch (error) {
      console.error("Error fetching compliance data:", error)
      setError("Failed to load compliance dashboard")
      toast({
        title: "Error",
        description: "Failed to load compliance dashboard",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [toast, isRegulator, isComplianceOfficer])

  const retryFetch = () => {
    fetchData()
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Compliance Dashboard
          </h1>
          <p className="text-slate-600 dark:text-slate-400">Loading...</p>
        </div>
        <LoadingSkeleton />
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Compliance Dashboard
          </h1>
        </div>
        <ErrorState title="Failed to load dashboard" description={error} onRetry={retryFetch} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            {isRegulator ? "Regulator Dashboard" : "Compliance Dashboard"}
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            {session?.user?.name || "Compliance Officer"} • 
            {isRegulator ? " Government oversight & approvals" : " Document verification & permit management"}
          </p>
        </div>
      </div>

      {/* Regulator Interface */}
      {isRegulator && (
        <>
          {/* Export Permit Review */}
          {regulatorPermitsData && (
            <RegulatorInterface 
              permits={regulatorPermitsData.permits || []}
            />
          )}
          
          {/* Certificate Approval */}
          {certificatesData && (
            <RegulatorCertificateApproval 
              certificates={certificatesData.certificates || []}
              summary={certificatesData.summary || {}}
            />
          )}
        </>
      )}

      {/* Compliance Officer Interface */}
      {isComplianceOfficer && (
        <>
          {/* Export Permit Approvals */}
          {permitsData && (
            <ExportPermitApproval 
              permits={permitsData.permits || []}
              summary={permitsData.summary || {}}
            />
          )}

          {/* Certificate Verification Workflow */}
          {certificatesData && (
            <CertificateVerificationWorkflow 
              certificates={certificatesData.certificates || []}
              summary={certificatesData.summary || {}}
            />
          )}
        </>
      )}
    </div>
  )
}
