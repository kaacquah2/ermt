"use client"

import type React from "react"
import { useState, useEffect, useMemo } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { Lock, CheckCircle2, AlertCircle, Eye, EyeOff, Shield } from "lucide-react"

type PasswordStrength = "weak" | "medium" | "strong" | "very-strong" | "none"

function calculatePasswordStrength(password: string): PasswordStrength {
  if (!password) return "none"

  let score = 0
  if (password.length >= 12) score += 2
  else if (password.length >= 8) score += 1

  if (/[a-z]/.test(password)) score += 1
  if (/[A-Z]/.test(password)) score += 1
  if (/[0-9]/.test(password)) score += 1
  if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) score += 1

  if (password.length >= 16) score += 1
  if (password.length >= 20) score += 1

  if (score <= 3) return "weak"
  if (score <= 5) return "medium"
  if (score <= 7) return "strong"
  return "very-strong"
}

function getPasswordRequirements(password: string) {
  const requirements = {
    length: password.length >= 12,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
  }
  return requirements
}

export default function ResetPasswordClient() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams.get("token")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()

  const passwordStrength = useMemo(() => calculatePasswordStrength(password), [password])
  const requirements = useMemo(() => getPasswordRequirements(password), [password])

  useEffect(() => {
    if (!token) {
      toast({
        title: "Error",
        description: "Invalid reset link",
        variant: "destructive",
      })
      router.push("/login")
    }
  }, [token, router, toast])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError("Passwords do not match")
      toast({
        title: "Error",
        description: "Passwords do not match",
        variant: "destructive",
      })
      return
    }

    // Check all requirements
    const allMet = Object.values(requirements).every((r) => r)
    if (!allMet) {
      setError("Password does not meet all requirements")
      toast({
        title: "Error",
        description: "Password does not meet all requirements",
        variant: "destructive",
      })
      return
    }

    try {
      setLoading(true)
      const response = await fetch("/api/auth/password-reset/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token,
          newPassword: password,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess(true)
        toast({
          title: "Success",
          description: "Password reset successfully",
        })
        setTimeout(() => {
          router.push("/login")
        }, 2000)
      } else {
        const errorMessage = data.error || "Failed to reset password"
        setError(errorMessage)
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error resetting password:", error)
      const errorMessage = "Failed to reset password. Please try again."
      setError(errorMessage)
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const getStrengthColor = (strength: PasswordStrength) => {
    switch (strength) {
      case "weak":
        return "bg-red-500"
      case "medium":
        return "bg-yellow-500"
      case "strong":
        return "bg-blue-500"
      case "very-strong":
        return "bg-green-500"
      default:
        return "bg-gray-300"
    }
  }

  const getStrengthLabel = (strength: PasswordStrength) => {
    switch (strength) {
      case "weak":
        return "Weak"
      case "medium":
        return "Medium"
      case "strong":
        return "Strong"
      case "very-strong":
        return "Very Strong"
      default:
        return "Enter password"
    }
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
              </div>
              <h2 className="text-2xl font-bold">Password Reset Successful</h2>
              <p className="text-slate-600 dark:text-slate-400">Redirecting to login...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center">
            <Shield className="h-8 w-8 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <CardTitle className="text-2xl">Reset Your Password</CardTitle>
            <CardDescription className="mt-2">Enter a new secure password for your account</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="password">New Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter new password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {/* Password Strength Indicator */}
              {password && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${getStrengthColor(passwordStrength)}`}
                        style={{
                          width:
                            passwordStrength === "none"
                              ? "0%"
                              : passwordStrength === "weak"
                                ? "25%"
                                : passwordStrength === "medium"
                                  ? "50%"
                                  : passwordStrength === "strong"
                                    ? "75%"
                                    : "100%",
                        }}
                      />
                    </div>
                    <span
                      className={`text-xs font-medium ${
                        passwordStrength === "weak"
                          ? "text-red-600"
                          : passwordStrength === "medium"
                            ? "text-yellow-600"
                            : passwordStrength === "strong"
                              ? "text-blue-600"
                              : passwordStrength === "very-strong"
                                ? "text-green-600"
                                : "text-gray-500"
                      }`}
                    >
                      {getStrengthLabel(passwordStrength)}
                    </span>
                  </div>

                  {/* Requirements Checklist */}
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 space-y-1.5 text-sm">
                    <p className="font-medium text-slate-700 dark:text-slate-300 mb-2">Requirements:</p>
                    <div
                      className={`flex items-center gap-2 ${
                        requirements.length ? "text-green-600 dark:text-green-400" : "text-slate-500"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                          requirements.length ? "border-green-600 bg-green-600" : "border-slate-300"
                        }`}
                      >
                        {requirements.length && <CheckCircle2 className="h-3 w-3 text-white" />}
                      </div>
                      <span>At least 12 characters</span>
                    </div>
                    <div
                      className={`flex items-center gap-2 ${
                        requirements.uppercase ? "text-green-600 dark:text-green-400" : "text-slate-500"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                          requirements.uppercase ? "border-green-600 bg-green-600" : "border-slate-300"
                        }`}
                      >
                        {requirements.uppercase && <CheckCircle2 className="h-3 w-3 text-white" />}
                      </div>
                      <span>One uppercase letter</span>
                    </div>
                    <div
                      className={`flex items-center gap-2 ${
                        requirements.lowercase ? "text-green-600 dark:text-green-400" : "text-slate-500"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                          requirements.lowercase ? "border-green-600 bg-green-600" : "border-slate-300"
                        }`}
                      >
                        {requirements.lowercase && <CheckCircle2 className="h-3 w-3 text-white" />}
                      </div>
                      <span>One lowercase letter</span>
                    </div>
                    <div
                      className={`flex items-center gap-2 ${
                        requirements.number ? "text-green-600 dark:text-green-400" : "text-slate-500"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                          requirements.number ? "border-green-600 bg-green-600" : "border-slate-300"
                        }`}
                      >
                        {requirements.number && <CheckCircle2 className="h-3 w-3 text-white" />}
                      </div>
                      <span>One number</span>
                    </div>
                    <div
                      className={`flex items-center gap-2 ${
                        requirements.special ? "text-green-600 dark:text-green-400" : "text-slate-500"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                          requirements.special ? "border-green-600 bg-green-600" : "border-slate-300"
                        }`}
                      >
                        {requirements.special && <CheckCircle2 className="h-3 w-3 text-white" />}
                      </div>
                      <span>One special character</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={loading}
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {confirmPassword && password !== confirmPassword && (
                <p className="text-sm text-red-600 dark:text-red-400">Passwords do not match</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={
                loading ||
                !password ||
                !confirmPassword ||
                password !== confirmPassword ||
                !Object.values(requirements).every((r) => r)
              }
              className="w-full h-11"
            >
              {loading ? (
                <>
                  <div className="mr-2 h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Resetting...
                </>
              ) : (
                <>
                  <Lock className="mr-2 h-4 w-4" />
                  Reset Password
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

