"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { signOut } from "next-auth/react"
import { useEffect } from "react"

import { Button } from "@/components/ui/button"

export default function ForbiddenClient() {
  const params = useSearchParams()
  const forceLogout = params.get("logout") === "1"

  // If privilege escalation was detected, we force a sign-out.
  useEffect(() => {
    if (!forceLogout) return
    // Fire-and-forget; NextAuth will redirect back to login.
    signOut({ callbackUrl: "/login" })
  }, [forceLogout])

  return (
    <div className="flex items-center gap-2">
      <Button asChild variant="outline">
        <Link href="/login">Go to login</Link>
      </Button>
      <Button variant="default" onClick={() => signOut({ callbackUrl: "/login" })}>
        Sign out
      </Button>
    </div>
  )
}

