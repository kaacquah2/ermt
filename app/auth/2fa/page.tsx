"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { Shield, CheckCircle2, XCircle } from "lucide-react"
// Using img tag instead of Next.js Image for external QR codes

export default function TwoFactorAuthPage() {
  const [setup, setSetup] = useState<{ secret: string; qrCode: string; backupCodes: string[] } | null>(null)
  const [verificationCode, setVerificationCode] = useState("")
  const [isEnabled, setIsEnabled] = useState(false)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const router = useRouter()

  useEffect(() => {
    // Check if 2FA is already enabled
    // In production, fetch from API
  }, [])

  const handleSetup = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/auth/2fa/setup", {
        method: "POST",
      })

      if (response.ok) {
        const data = await response.json()
        setSetup(data)
      } else {
        toast({
          title: "Error",
          description: "Failed to setup 2FA",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error setting up 2FA:", error)
      toast({
        title: "Error",
        description: "Failed to setup 2FA",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = async () => {
    if (!setup || !verificationCode) {
      toast({
        title: "Error",
        description: "Please enter verification code",
        variant: "destructive",
      })
      return
    }

    try {
      setLoading(true)
      const response = await fetch("/api/auth/2fa/setup", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          secret: setup.secret,
          token: verificationCode,
        }),
      })

      if (response.ok) {
        setIsEnabled(true)
        toast({
          title: "Success",
          description: "2FA enabled successfully",
        })
        router.push("/settings")
      } else {
        toast({
          title: "Error",
          description: "Invalid verification code",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error verifying 2FA:", error)
      toast({
        title: "Error",
        description: "Failed to verify code",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container max-w-2xl mx-auto py-8">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-6 w-6" />
            <CardTitle>Two-Factor Authentication</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {isEnabled ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="h-16 w-16 text-green-600 mx-auto" />
              <h3 className="text-xl font-semibold">2FA is Enabled</h3>
              <p className="text-slate-600">Your account is protected with two-factor authentication.</p>
            </div>
          ) : setup ? (
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold mb-2">Scan QR Code</h3>
                <p className="text-sm text-slate-600 mb-4">
                  Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.)
                </p>
                <div className="flex justify-center p-4 bg-white rounded-lg border">
                  <img
                    src={setup.qrCode}
                    alt="2FA QR Code"
                    className="w-48 h-48"
                  />
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Backup Codes</h3>
                <p className="text-sm text-slate-600 mb-2">
                  Save these codes in a safe place. You can use them to access your account if you lose your device.
                </p>
                <div className="bg-slate-50 p-4 rounded-lg space-y-2">
                  {setup.backupCodes.map((code, idx) => (
                    <div key={idx} className="font-mono text-sm">
                      {code}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <Label htmlFor="verification-code">Enter Verification Code</Label>
                <Input
                  id="verification-code"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  placeholder="000000"
                  maxLength={6}
                  className="mt-2"
                />
                <Button
                  onClick={handleVerify}
                  disabled={loading || verificationCode.length !== 6}
                  className="w-full mt-4"
                >
                  Verify & Enable
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-slate-600">
                Two-factor authentication adds an extra layer of security to your account.
              </p>
              <Button onClick={handleSetup} disabled={loading} className="w-full">
                Setup 2FA
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
