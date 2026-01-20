import { auth } from "@/lib/auth"
import { roleHomePath } from "@/lib/roles"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"

export default async function HomePage() {
  const session = await auth()
  redirect(session?.user ? roleHomePath(session.user.role) : "/login")
}

