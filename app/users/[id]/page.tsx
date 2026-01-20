"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Breadcrumb } from "@/components/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { useSession } from "next-auth/react"
import { ArrowLeft, Save, User, Mail, Phone, MapPin, Shield } from "lucide-react"
import { LoadingSkeleton } from "@/components/loading-skeleton"
import { ErrorState } from "@/components/error-state"
import { StatusBadge } from "@/components/status-badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface UserProfile {
  id: string
  name: string | null
  email: string
  role: string
  department: string | null
  phone: string | null
  address: string | null
  country: string | null
  city: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export default function UserProfilePage() {
  const params = useParams()
  const router = useRouter()
  const userId = params.id as string
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [formData, setFormData] = useState<Partial<UserProfile>>({})
  const { toast } = useToast()
  const { data: session } = useSession()
  const isOwnProfile = session?.user?.id === userId

  const fetchUser = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`/api/users/${userId}`)
      if (response.ok) {
        const data = await response.json()
        setUser(data)
        setFormData(data)
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || "Failed to load user")
        toast({
          title: "Error",
          description: errorData.error || "Failed to load user",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching user:", error)
      setError("Failed to load user")
      toast({
        title: "Error",
        description: "Failed to load user",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUser()
  }, [userId])

  const handleSave = async () => {
    try {
      const response = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Profile updated successfully",
        })
        setEditing(false)
        fetchUser()
      } else {
        const errorData = await response.json().catch(() => ({}))
        toast({
          title: "Error",
          description: errorData.error || "Failed to update profile",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error updating user:", error)
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return <LoadingSkeleton.DetailPageSkeleton />
  }

  if (error) {
    return <ErrorState title="Failed to load user" description={error} onRetry={fetchUser} />
  }

  if (!user) {
    return <ErrorState title="User not found" description="The user you're looking for doesn't exist" onRetry={fetchUser} />
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: isOwnProfile ? "My Profile" : "Users", href: isOwnProfile ? "/users" : "/admin/users" },
          { label: user.name || user.email },
        ]}
      />

      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">{user.name || "User Profile"}</h1>
          <p className="text-slate-600 mt-1">{isOwnProfile ? "Your profile information" : "User profile details"}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          {editing ? (
            <>
              <Button variant="outline" onClick={() => {
                setEditing(false)
                setFormData(user)
              }}>
                Cancel
              </Button>
              <Button onClick={handleSave}>
                <Save className="mr-2 h-4 w-4" />
                Save Changes
              </Button>
            </>
          ) : (
            <Button onClick={() => setEditing(true)}>
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Profile */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Personal Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="name">Full Name</Label>
                {editing ? (
                  <Input
                    id="name"
                    value={formData.name || ""}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                ) : (
                  <p className="mt-1 font-medium">{user.name || "N/A"}</p>
                )}
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                {editing ? (
                  <Input
                    id="email"
                    type="email"
                    value={formData.email || ""}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                ) : (
                  <p className="mt-1 font-medium flex items-center gap-2">
                    <Mail className="h-4 w-4 text-slate-500" />
                    {user.email}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="phone">Phone</Label>
                {editing ? (
                  <Input
                    id="phone"
                    value={formData.phone || ""}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                ) : (
                  <p className="mt-1 font-medium flex items-center gap-2">
                    <Phone className="h-4 w-4 text-slate-500" />
                    {user.phone || "N/A"}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Address Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="address">Address</Label>
                {editing ? (
                  <Input
                    id="address"
                    value={formData.address || ""}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                ) : (
                  <p className="mt-1 font-medium">{user.address || "N/A"}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="city">City</Label>
                  {editing ? (
                    <Input
                      id="city"
                      value={formData.city || ""}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    />
                  ) : (
                    <p className="mt-1 font-medium">{user.city || "N/A"}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="country">Country</Label>
                  {editing ? (
                    <Input
                      id="country"
                      value={formData.country || ""}
                      onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    />
                  ) : (
                    <p className="mt-1 font-medium">{user.country || "N/A"}</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Account Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Role</Label>
                <p className="mt-1 font-medium capitalize">{user.role.replace("-", " ")}</p>
              </div>
              <div>
                <Label>Department</Label>
                <p className="mt-1 font-medium capitalize">
                  {user.department ? user.department.replace("-", " ") : "N/A"}
                </p>
              </div>
              <div>
                <Label>Status</Label>
                <div className="mt-1">
                  <StatusBadge status={user.isActive ? "active" : "inactive"} />
                </div>
              </div>
              <div>
                <Label>Member Since</Label>
                <p className="mt-1 font-medium">
                  {new Date(user.createdAt).toLocaleDateString()}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
