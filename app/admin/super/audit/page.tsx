import { redirect } from "next/navigation"

export default function SuperAdminAuditLogsPage() {
  // Audit log UI currently lives under the shared admin section.
  redirect("/admin/audit-logs")
}

