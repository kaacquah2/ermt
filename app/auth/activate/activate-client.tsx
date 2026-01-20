"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { CheckCircle, Lock, Mail } from "lucide-react"

export default function ActivateAccountClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const [token, setToken] = useState("")
  const [requestId, setRequestId] = useState("")
  const [email, setEmail] = useState("")
  const [fullName, setFullName] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [loading, setLoading] = useState(true)
  const [activating, setActivating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [validated, setValidated] = useState(false)

  useEffect(() => {
    const tokenParam = searchParams.get("token")
    const idParam = searchParams.get("id")

    if (tokenParam && idParam) {
      setToken(tokenParam)
      setRequestId(idParam)
      validateToken(idParam, tokenParam)
    } else {
      setError("Invalid activation link. Please check your email.")
      setLoading(false)
    }
  }, [searchParams])

  const validateToken = async (id: string, token: string) => {
    try {
      const response = await fetch(`/api/user-requests/${id}/activate?token=${token}`)
      if (response.ok) {
        const data = await response.json()
        setEmail(data.email)
        setFullName(data.fullName)
        setValidated(true)
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || "Invalid or expired activation token")
      }
    } catch (error) {
      console.error("Error validating token:", error)
      setError("Failed to validate activation token")
    } finally {
      setLoading(false)
    }
  }

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault()

    if (password.length < 8) {
      toast({
        title: "Error",
        description: "Password must be at least 8 characters long",
        variant: "destructive",
      })
      return
    }

    if (password !== confirmPassword) {
      toast({
        title: "Error",
        description: "Passwords do not match",
        variant: "destructive",
      })
      return
    }

    try {
      setActivating(true)
      const response = await fetch(`/api/user-requests/${requestId}/activate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Account activated successfully! You can now log in.",
        })
        setTimeout(() => {
          router.push("/login")
        }, 2000)
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to activate account",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error activating account:", error)
      toast({
        title: "Error",
        description: "Failed to activate account",
        variant: "destructive",
      })
    } finally {
      setActivating(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSkeleton.DetailPageSkeleton />
      </div>
    )
  }

  if (error && !validated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Activation Error</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push("/login")} className="w-full">
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-900">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-12 h-12 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
            <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
          </div>
          <CardTitle className="text-2xl">Activate Your Account</CardTitle>
          <CardDescription>
            Welcome, {fullName}! Please set your password to activate your account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleActivate} className="space-y-4">
            <div>
              <Label className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Email
              </Label>
              <Input
                type="email"
                value={email}
                disabled
                className="mt-1 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <Label className="flex items-center gap-2">
                <Lock className="h-4 w-4" />
                New Password
              </Label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password (min. 8 characters)"
                required
                minLength={8}
                className="mt-1"
              />
              <p className="mt-1 text-xs text-slate-500">
                Password must be at least 8 characters long
              </p>
            </div>
            <div>
              <Label>Confirm Password</Label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password"
                required
                className="mt-1"
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={activating || !password || !confirmPassword}
            >
              {activating ? "Activating..." : "Activate Account"}
            </Button>
          </form>
          <p className="mt-4 text-xs text-center text-slate-500">
            By activating your account, you agree to our terms of service and privacy policy.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

