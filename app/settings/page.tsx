import { redirect } from "next/navigation"

export default function SettingsRootPage() {
  // Central settings landing currently lives under Security.
  redirect("/settings/security")
}

