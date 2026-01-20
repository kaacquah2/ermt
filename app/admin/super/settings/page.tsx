import { redirect } from "next/navigation"

export default function SuperAdminSettingsPage() {
  // Settings UI currently lives under the shared admin section.
  redirect("/admin/settings")
}

