"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { useToast } from "@/hooks/use-toast"
import { Shield, Mail, Loader2, AlertCircle, CheckCircle2 } from "lucide-react"
import { generateDeviceFingerprint } from "@/lib/device-fingerprint"

export default function VerifyDevicePage() {
  const router = useRouter()
  const [otp, setOtp] = useState("")
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [trustDevice, setTrustDevice] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [deviceFingerprint, setDeviceFingerprint] = useState<string | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    // Generate device fingerprint on mount
    const userAgent = navigator.userAgent
    const screenResolution = `${window.screen.width}x${window.screen.height}`
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const language = navigator.language

    const fingerprint = generateDeviceFingerprint(userAgent, undefined, {
      screenResolution,
      timezone,
      language,
      platform: navigator.platform,
    })

    setDeviceFingerprint(fingerprint.fingerprint)
  }, [])

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!otp || otp.length !== 6) {
      toast({
        title: "Error",
        description: "Please enter a valid 6-digit code",
        variant: "destructive",
      })
      return
    }

    if (!deviceFingerprint) {
      toast({
        title: "Error",
        description: "Device fingerprint not available",
        variant: "destructive",
      })
      return
    }

    try {
      setLoading(true)
      const response = await fetch('/api/auth/verify-device', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          otp,
          deviceFingerprint,
          trustDevice,
          userAgent: navigator.userAgent,
          screenResolution: `${window.screen.width}x${window.screen.height}`,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          language: navigator.language,
          platform: navigator.platform,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast({
          title: "Success",
          description: "Device verified successfully",
        })
        // Redirect to dashboard
        setTimeout(() => {
          router.push('/dashboard')
        }, 1000)
      } else {
        toast({
          title: "Error",
          description: data.error || "Invalid verification code",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error('Error verifying device:', error)
      toast({
        title: "Error",
        description: "Failed to verify device",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (countdown > 0) return

    try {
      setResending(true)
      const response = await fetch('/api/auth/resend-device-otp', {
        method: 'PUT',
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Verification code sent to your email",
        })
        setCountdown(60) // 60 second cooldown
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.error || "Failed to resend code",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error('Error resending OTP:', error)
      toast({
        title: "Error",
        description: "Failed to resend code",
        variant: "destructive",
      })
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center">
            <Shield className="h-8 w-8 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <CardTitle className="text-2xl">Verify Your Device</CardTitle>
            <CardDescription className="mt-2">
              We detected a new device. Please verify your identity to continue.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-2">
              <Mail className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-blue-900 dark:text-blue-200">
                  Check your email
                </p>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                  We've sent a 6-digit verification code to your email address.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="otp">Verification Code</Label>
              <Input
                id="otp"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                placeholder="000000"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
                disabled={loading}
                className="h-12 text-center text-2xl font-mono tracking-widest"
              />
              <p className="text-xs text-slate-500 text-center">
                Enter the 6-digit code from your email
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="trust"
                checked={trustDevice}
                onCheckedChange={(checked) => setTrustDevice(checked === true)}
                disabled={loading}
              />
              <Label
                htmlFor="trust"
                className="text-sm font-normal cursor-pointer"
              >
                Trust this device (skip verification on future logins)
              </Label>
            </div>

            <Button
              type="submit"
              disabled={loading || !otp || otp.length !== 6}
              className="w-full h-11"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <Shield className="mr-2 h-4 w-4" />
                  Verify Device
                </>
              )}
            </Button>

            <div className="text-center">
              <button
                type="button"
                onClick={handleResend}
                disabled={resending || countdown > 0}
                className="text-sm text-primary hover:underline disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                {resending ? (
                  <>
                    <Loader2 className="inline mr-1 h-3 w-3 animate-spin" />
                    Sending...
                  </>
                ) : countdown > 0 ? (
                  `Resend code in ${countdown}s`
                ) : (
                  'Resend verification code'
                )}
              </button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
