import { redirect } from "next/navigation"

export default function SuperAdminSessionsPage() {
  // Session monitor UI currently lives under the shared admin security section.
  redirect("/admin/security/sessions")
}

