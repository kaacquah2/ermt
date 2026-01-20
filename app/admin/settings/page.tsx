"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"
import { Save, Bell, Database, Shield, Building2, CreditCard, Truck, DollarSign, Plus, Trash2, Edit } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

interface Company {
  id: string
  name: string
  registrationNumber?: string
  taxId?: string
  address?: string
  city?: string
  country: string
  phone?: string
  email?: string
  website?: string
  status: string
  notes?: string
}

export default function AdminSettingsPage() {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [companies, setCompanies] = useState<Company[]>([])
  const [showCompanyDialog, setShowCompanyDialog] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)
  
  const [settings, setSettings] = useState({
    // System Settings
    systemName: "ERMT Platform",
    systemEmail: "admin@exportco.com",
    maintenanceMode: false,
    allowRegistration: false, // Always false - only admins can create users
    
    // Notification Settings
    emailNotifications: true,
    pushNotifications: true,
    
    // Database Settings
    backupFrequency: "daily",
    retentionDays: 90,
    
    // Security Settings
    sessionTimeout: 30,
    require2FA: false,
    passwordMinLength: 8,
    
    // Payment Gateway
    paymentGatewayProvider: "",
    paymentGatewayApiKey: "",
    paymentGatewaySecret: "",
    paymentGatewayUrl: "",
    paymentGatewayEnabled: false,
    
    // Shipping API
    shippingApiProvider: "",
    shippingApiKey: "",
    shippingApiUrl: "",
    shippingApiEnabled: false,
    
    // Approval Limits
    operationsManagerLimit: 1000000,
    logisticsOfficerLimit: 100000,
    financeOfficerLimit: 500000,
    complianceOfficerLimit: 500000,
  })
  
  const [newCompany, setNewCompany] = useState({
    name: "",
    registrationNumber: "",
    taxId: "",
    address: "",
    city: "",
    country: "Ghana",
    phone: "",
    email: "",
    website: "",
    notes: "",
  })

  useEffect(() => {
    fetchCompanies()
    fetchSettings()
  }, [])

  const fetchCompanies = async () => {
    try {
      const response = await fetch("/api/companies")
      if (response.ok) {
        const data = await response.json()
        setCompanies(data)
      }
    } catch (error) {
      console.error("Error fetching companies:", error)
    }
  }

  const fetchSettings = async () => {
    try {
      const response = await fetch("/api/admin/settings")
      if (response.ok) {
        const data = await response.json()
        setSettings(prev => ({ ...prev, ...data }))
      }
    } catch (error) {
      console.error("Error fetching settings:", error)
    }
  }

  const handleSaveSettings = async () => {
    setLoading(true)
    try {
      // Save payment gateway settings
      await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "payment-gateway",
          category: "payment-gateway",
          value: {
            provider: settings.paymentGatewayProvider,
            apiKey: settings.paymentGatewayApiKey,
            secret: settings.paymentGatewaySecret,
            url: settings.paymentGatewayUrl,
            enabled: settings.paymentGatewayEnabled,
          },
        }),
      })

      // Save shipping API settings
      await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "shipping-api",
          category: "shipping-api",
          value: {
            provider: settings.shippingApiProvider,
            apiKey: settings.shippingApiKey,
            url: settings.shippingApiUrl,
            enabled: settings.shippingApiEnabled,
          },
        }),
      })

      // Save approval limits
      await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "approval-limits",
          category: "approval-limits",
          value: {
            operationsManager: settings.operationsManagerLimit,
            logisticsOfficer: settings.logisticsOfficerLimit,
            financeOfficer: settings.financeOfficerLimit,
            complianceOfficer: settings.complianceOfficerLimit,
          },
        }),
      })

      toast({
        title: "Success",
        description: "Settings saved successfully",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save settings",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSaveCompany = async () => {
    try {
      if (editingCompany) {
        // Update existing company
        const response = await fetch(`/api/companies/${editingCompany.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newCompany),
        })
        if (response.ok) {
          toast({ title: "Success", description: "Company updated successfully" })
          fetchCompanies()
          setShowCompanyDialog(false)
          setEditingCompany(null)
          setNewCompany({
            name: "",
            registrationNumber: "",
            taxId: "",
            address: "",
            city: "",
            country: "Ghana",
            phone: "",
            email: "",
            website: "",
            notes: "",
          })
        }
      } else {
        // Create new company
        const response = await fetch("/api/companies", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newCompany),
        })
        if (response.ok) {
          toast({ title: "Success", description: "Company created successfully" })
          fetchCompanies()
          setShowCompanyDialog(false)
          setNewCompany({
            name: "",
            registrationNumber: "",
            taxId: "",
            address: "",
            city: "",
            country: "Ghana",
            phone: "",
            email: "",
            website: "",
            notes: "",
          })
        }
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save company",
        variant: "destructive",
      })
    }
  }

  const handleDeleteCompany = async (id: string) => {
    if (!confirm("Are you sure you want to delete this company?")) return
    
    try {
      const response = await fetch(`/api/companies/${id}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast({ title: "Success", description: "Company deleted successfully" })
        fetchCompanies()
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete company",
        variant: "destructive",
      })
    }
  }

  const handleEditCompany = (company: Company) => {
    setEditingCompany(company)
    setNewCompany({
      name: company.name,
      registrationNumber: company.registrationNumber || "",
      taxId: company.taxId || "",
      address: company.address || "",
      city: company.city || "",
      country: company.country || "Ghana",
      phone: company.phone || "",
      email: company.email || "",
      website: company.website || "",
      notes: company.notes || "",
    })
    setShowCompanyDialog(true)
  }

  const departments = [
    { value: "operations", label: "Operations" },
    { value: "trade-sales", label: "Trade & Sales" },
    { value: "finance", label: "Finance" },
    { value: "compliance-legal", label: "Compliance & Legal" },
    { value: "it-systems", label: "IT & Systems" },
    { value: "executive", label: "Executive" },
  ]

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">System Settings</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">Configure system-wide settings and integrations</p>
        </div>
        <Button onClick={handleSaveSettings} disabled={loading}>
          <Save className="mr-2 h-4 w-4" />
          Save All Changes
        </Button>
      </div>

      {/* Companies Management */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Companies & Departments
              </CardTitle>
              <CardDescription>Manage companies and view available departments</CardDescription>
            </div>
            <Dialog open={showCompanyDialog} onOpenChange={setShowCompanyDialog}>
              <DialogTrigger asChild>
                <Button onClick={() => { setEditingCompany(null); setNewCompany({ name: "", registrationNumber: "", taxId: "", address: "", city: "", country: "Ghana", phone: "", email: "", website: "", notes: "" }) }}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Company
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingCompany ? "Edit Company" : "Create New Company"}</DialogTitle>
                  <DialogDescription>Enter company information below</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="companyName">Company Name *</Label>
                    <Input
                      id="companyName"
                      value={newCompany.name}
                      onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                      placeholder="Enter company name"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="registrationNumber">Registration Number</Label>
                      <Input
                        id="registrationNumber"
                        value={newCompany.registrationNumber}
                        onChange={(e) => setNewCompany({ ...newCompany, registrationNumber: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="taxId">Tax ID</Label>
                      <Input
                        id="taxId"
                        value={newCompany.taxId}
                        onChange={(e) => setNewCompany({ ...newCompany, taxId: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="address">Address</Label>
                    <Input
                      id="address"
                      value={newCompany.address}
                      onChange={(e) => setNewCompany({ ...newCompany, address: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="city">City</Label>
                      <Input
                        id="city"
                        value={newCompany.city}
                        onChange={(e) => setNewCompany({ ...newCompany, city: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="country">Country</Label>
                      <Input
                        id="country"
                        value={newCompany.country}
                        onChange={(e) => setNewCompany({ ...newCompany, country: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="phone">Phone</Label>
                      <Input
                        id="phone"
                        value={newCompany.phone}
                        onChange={(e) => setNewCompany({ ...newCompany, phone: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={newCompany.email}
                        onChange={(e) => setNewCompany({ ...newCompany, email: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="website">Website</Label>
                    <Input
                      id="website"
                      value={newCompany.website}
                      onChange={(e) => setNewCompany({ ...newCompany, website: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="notes">Notes</Label>
                    <Textarea
                      id="notes"
                      value={newCompany.notes}
                      onChange={(e) => setNewCompany({ ...newCompany, notes: e.target.value })}
                      rows={3}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowCompanyDialog(false)}>Cancel</Button>
                  <Button onClick={handleSaveCompany}>Save Company</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <Label className="mb-2 block">Available Departments</Label>
              <div className="grid grid-cols-3 gap-2">
                {departments.map((dept) => (
                  <div key={dept.value} className="p-2 border rounded-md text-sm">
                    {dept.label}
                  </div>
                ))}
              </div>
              <p className="text-sm text-slate-500 mt-2">Departments are predefined in the system. Users can be assigned to departments when creating or editing their profiles.</p>
            </div>
            
            <div className="mt-6">
              <Label className="mb-2 block">Companies</Label>
              {companies.length === 0 ? (
                <p className="text-sm text-slate-500">No companies created yet. Click "Add Company" to create one.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Registration #</TableHead>
                      <TableHead>Country</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {companies.map((company) => (
                      <TableRow key={company.id}>
                        <TableCell className="font-medium">{company.name}</TableCell>
                        <TableCell>{company.registrationNumber || "-"}</TableCell>
                        <TableCell>{company.country}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded text-xs ${company.status === "active" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>
                            {company.status}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="sm" onClick={() => handleEditCompany(company)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteCompany(company.id)}>
                              <Trash2 className="h-4 w-4 text-red-600" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment Gateway Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Payment Gateway Configuration
          </CardTitle>
          <CardDescription>Configure payment gateway integration for processing payments</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="paymentGatewayEnabled">Enable Payment Gateway</Label>
              <p className="text-sm text-slate-500">Enable payment processing integration</p>
            </div>
            <Switch
              id="paymentGatewayEnabled"
              checked={settings.paymentGatewayEnabled}
              onCheckedChange={(checked) => setSettings({ ...settings, paymentGatewayEnabled: checked })}
            />
          </div>
          {settings.paymentGatewayEnabled && (
            <>
              <div>
                <Label htmlFor="paymentGatewayProvider">Provider</Label>
                <Select
                  value={settings.paymentGatewayProvider}
                  onValueChange={(value) => setSettings({ ...settings, paymentGatewayProvider: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select payment gateway" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="stripe">Stripe</SelectItem>
                    <SelectItem value="paypal">PayPal</SelectItem>
                    <SelectItem value="square">Square</SelectItem>
                    <SelectItem value="bank-transfer">Bank Transfer</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="paymentGatewayApiKey">API Key</Label>
                <Input
                  id="paymentGatewayApiKey"
                  type="password"
                  value={settings.paymentGatewayApiKey}
                  onChange={(e) => setSettings({ ...settings, paymentGatewayApiKey: e.target.value })}
                  placeholder="Enter API key"
                />
              </div>
              <div>
                <Label htmlFor="paymentGatewaySecret">Secret Key</Label>
                <Input
                  id="paymentGatewaySecret"
                  type="password"
                  value={settings.paymentGatewaySecret}
                  onChange={(e) => setSettings({ ...settings, paymentGatewaySecret: e.target.value })}
                  placeholder="Enter secret key"
                />
              </div>
              <div>
                <Label htmlFor="paymentGatewayUrl">API URL</Label>
                <Input
                  id="paymentGatewayUrl"
                  value={settings.paymentGatewayUrl}
                  onChange={(e) => setSettings({ ...settings, paymentGatewayUrl: e.target.value })}
                  placeholder="https://api.payment-provider.com"
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Shipping API Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5" />
            Shipping API Configuration
          </CardTitle>
          <CardDescription>Configure shipping company API integration for rates and tracking</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="shippingApiEnabled">Enable Shipping API</Label>
              <p className="text-sm text-slate-500">Enable shipping company integration</p>
            </div>
            <Switch
              id="shippingApiEnabled"
              checked={settings.shippingApiEnabled}
              onCheckedChange={(checked) => setSettings({ ...settings, shippingApiEnabled: checked })}
            />
          </div>
          {settings.shippingApiEnabled && (
            <>
              <div>
                <Label htmlFor="shippingApiProvider">Provider</Label>
                <Select
                  value={settings.shippingApiProvider}
                  onValueChange={(value) => setSettings({ ...settings, shippingApiProvider: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select shipping provider" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="maersk">Maersk</SelectItem>
                    <SelectItem value="msc">MSC</SelectItem>
                    <SelectItem value="cosco">COSCO</SelectItem>
                    <SelectItem value="evergreen">Evergreen</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="shippingApiKey">API Key</Label>
                <Input
                  id="shippingApiKey"
                  type="password"
                  value={settings.shippingApiKey}
                  onChange={(e) => setSettings({ ...settings, shippingApiKey: e.target.value })}
                  placeholder="Enter API key"
                />
              </div>
              <div>
                <Label htmlFor="shippingApiUrl">API URL</Label>
                <Input
                  id="shippingApiUrl"
                  value={settings.shippingApiUrl}
                  onChange={(e) => setSettings({ ...settings, shippingApiUrl: e.target.value })}
                  placeholder="https://api.shipping-provider.com"
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Approval Limits Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Approval Limits Configuration
          </CardTitle>
          <CardDescription>Set maximum contract values that each role can approve</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="operationsManagerLimit">Operations Manager Limit (USD)</Label>
              <Input
                id="operationsManagerLimit"
                type="number"
                value={settings.operationsManagerLimit}
                onChange={(e) => setSettings({ ...settings, operationsManagerLimit: parseInt(e.target.value) || 0 })}
              />
              <p className="text-sm text-slate-500 mt-1">Default: $1,000,000</p>
            </div>
            <div>
              <Label htmlFor="logisticsOfficerLimit">Logistics Officer Limit (USD)</Label>
              <Input
                id="logisticsOfficerLimit"
                type="number"
                value={settings.logisticsOfficerLimit}
                onChange={(e) => setSettings({ ...settings, logisticsOfficerLimit: parseInt(e.target.value) || 0 })}
              />
              <p className="text-sm text-slate-500 mt-1">Default: $100,000</p>
            </div>
            <div>
              <Label htmlFor="financeOfficerLimit">Finance Officer Limit (USD)</Label>
              <Input
                id="financeOfficerLimit"
                type="number"
                value={settings.financeOfficerLimit}
                onChange={(e) => setSettings({ ...settings, financeOfficerLimit: parseInt(e.target.value) || 0 })}
              />
              <p className="text-sm text-slate-500 mt-1">Default: $500,000</p>
            </div>
            <div>
              <Label htmlFor="complianceOfficerLimit">Compliance Officer Limit (USD)</Label>
              <Input
                id="complianceOfficerLimit"
                type="number"
                value={settings.complianceOfficerLimit}
                onChange={(e) => setSettings({ ...settings, complianceOfficerLimit: parseInt(e.target.value) || 0 })}
              />
              <p className="text-sm text-slate-500 mt-1">Default: $500,000</p>
            </div>
          </div>
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-md">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              <strong>Note:</strong> CEO and Super Admin have unlimited approval limits. These limits apply to contracts that require approval from specific departments.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Existing System Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            System Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="systemName">System Name</Label>
            <Input
              id="systemName"
              value={settings.systemName}
              onChange={(e) => setSettings({ ...settings, systemName: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="systemEmail">System Email</Label>
            <Input
              id="systemEmail"
              type="email"
              value={settings.systemEmail}
              onChange={(e) => setSettings({ ...settings, systemEmail: e.target.value })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="maintenanceMode">Maintenance Mode</Label>
              <p className="text-sm text-slate-500">Disable access for all users except admins</p>
            </div>
            <Switch
              id="maintenanceMode"
              checked={settings.maintenanceMode}
              onCheckedChange={(checked) => setSettings({ ...settings, maintenanceMode: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="allowRegistration">User Registration</Label>
              <p className="text-sm text-slate-500">User registration is disabled. Only administrators can create users.</p>
            </div>
            <Switch
              id="allowRegistration"
              checked={false}
              disabled={true}
              className="opacity-50 cursor-not-allowed"
            />
          </div>
        </CardContent>
      </Card>

      {/* Notification Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notification Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="emailNotifications">Email Notifications (Gmail)</Label>
              <p className="text-sm text-slate-500">Send notifications via Gmail</p>
            </div>
            <Switch
              id="emailNotifications"
              checked={settings.emailNotifications}
              onCheckedChange={(checked) => setSettings({ ...settings, emailNotifications: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="pushNotifications">Push Notifications</Label>
              <p className="text-sm text-slate-500">Enable browser push notifications</p>
            </div>
            <Switch
              id="pushNotifications"
              checked={settings.pushNotifications}
              onCheckedChange={(checked) => setSettings({ ...settings, pushNotifications: checked })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Database Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Database & Backup
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="backupFrequency">Backup Frequency</Label>
            <Select
              value={settings.backupFrequency}
              onValueChange={(value) => setSettings({ ...settings, backupFrequency: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hourly">Hourly</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="retentionDays">Data Retention (Days)</Label>
            <Input
              id="retentionDays"
              type="number"
              value={settings.retentionDays}
              onChange={(e) => setSettings({ ...settings, retentionDays: parseInt(e.target.value) || 90 })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Security Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Security Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="sessionTimeout">Session Timeout (minutes)</Label>
            <Input
              id="sessionTimeout"
              type="number"
              value={settings.sessionTimeout}
              onChange={(e) => setSettings({ ...settings, sessionTimeout: parseInt(e.target.value) || 30 })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="require2FA">Require Two-Factor Authentication</Label>
              <p className="text-sm text-slate-500">Force 2FA for all users</p>
            </div>
            <Switch
              id="require2FA"
              checked={settings.require2FA}
              onCheckedChange={(checked) => setSettings({ ...settings, require2FA: checked })}
            />
          </div>
          <div>
            <Label htmlFor="passwordMinLength">Minimum Password Length</Label>
            <Input
              id="passwordMinLength"
              type="number"
              value={settings.passwordMinLength}
              onChange={(e) => setSettings({ ...settings, passwordMinLength: parseInt(e.target.value) || 8 })}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
