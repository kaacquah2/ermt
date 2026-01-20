import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { roleHomePath } from "@/lib/roles"

export const dynamic = "force-dynamic"

export default async function ComplianceIndexPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  redirect(roleHomePath(session.user.role))
}

