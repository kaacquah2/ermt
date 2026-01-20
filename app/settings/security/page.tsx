"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Shield, Lock, Mail, Monitor, Activity } from "lucide-react"
import Link from "next/link"

export default function SecuritySettingsPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [emailVerified, setEmailVerified] = useState(false)
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false)

  useEffect(() => {
    // Fetch security status
    // In production, fetch from API
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Security Settings</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">Manage your account security and privacy</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Email Verification */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                <CardTitle>Email Verification</CardTitle>
              </div>
              {emailVerified ? (
                <Badge variant="success">Verified</Badge>
              ) : (
                <Badge variant="secondary">Not Verified</Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600 mb-4">
              {emailVerified
                ? "Your email address has been verified."
                : "Verify your email address to secure your account."}
            </p>
            {!emailVerified && (
              <Button
                onClick={async () => {
                  const response = await fetch("/api/auth/verify-email", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "request" }),
                  })
                  if (response.ok) {
                    alert("Verification email sent!")
                  }
                }}
              >
                Send Verification Email
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Two-Factor Authentication */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                <CardTitle>Two-Factor Authentication</CardTitle>
              </div>
              {twoFactorEnabled ? (
                <Badge variant="success">Enabled</Badge>
              ) : (
                <Badge variant="secondary">Disabled</Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              {twoFactorEnabled
                ? "Your account is protected with 2FA."
                : "Add an extra layer of security to your account."}
            </p>
            <Button onClick={() => router.push("/auth/2fa")} variant={twoFactorEnabled ? "outline" : "default"}>
              {twoFactorEnabled ? "Manage 2FA" : "Setup 2FA"}
            </Button>
          </CardContent>
        </Card>

        {/* Password */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              <CardTitle>Password</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Change your password regularly to keep your account secure.
            </p>
            <Button onClick={() => router.push("/settings/password")} variant="outline">
              Change Password
            </Button>
          </CardContent>
        </Card>

        {/* Active Sessions */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Monitor className="h-5 w-5" />
              <CardTitle>Active Sessions</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600 mb-4">View and manage your active sessions.</p>
            <Button onClick={() => router.push("/settings/sessions")} variant="outline">
              Manage Sessions
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Activity Log */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            <CardTitle>Activity Log</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-600 mb-4">View your account activity and security events.</p>
          <Button onClick={() => router.push("/settings/activity")} variant="outline">
            View Activity Log
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
