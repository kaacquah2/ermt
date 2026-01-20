import { roleHomePath, type UserRole } from "../roles"
import type { Permission } from "../rbac"

export type NavItem = {
  label: string
  href: string
  icon: string
  permissions?: Permission[]
}

function dashboard(role: UserRole): NavItem {
  return { label: "Dashboard", href: roleHomePath(role), icon: "📊", permissions: ["view-dashboard"] }
}

const messages: NavItem = { label: "Messages", href: "/messages", icon: "💬", permissions: ["view-messages"] }
const notifications: NavItem = {
  label: "Notifications",
  href: "/notifications",
  icon: "🔔",
  permissions: ["view-notifications"],
}

export const roleNavigation: Record<UserRole, NavItem[]> = {
  "Super Admin": [
    dashboard("Super Admin"),
    messages,
    notifications,
    { label: "Users", href: "/admin/super/users", icon: "👥", permissions: ["manage-users"] },
    { label: "Roles", href: "/admin/super/roles", icon: "🧩", permissions: ["manage-users"] },
    { label: "Security", href: "/admin/super/security", icon: "🛡️", permissions: ["manage-settings"] },
    { label: "Sessions", href: "/admin/super/sessions", icon: "🧾", permissions: ["manage-users"] },
    { label: "Audit", href: "/admin/super/audit", icon: "📋", permissions: ["view-audit-logs"] },
    { label: "Settings", href: "/admin/super/settings", icon: "⚙️", permissions: ["manage-settings"] },
    { label: "Reports", href: "/reports", icon: "📈", permissions: ["view-reports"] },
  ],

  "System Admin": [
    dashboard("System Admin"),
    notifications,
    { label: "Users", href: "/admin/users", icon: "👥", permissions: ["manage-users"] },
    { label: "Security Sessions", href: "/admin/security/sessions", icon: "🧾", permissions: ["manage-users"] },
    { label: "Password Policy", href: "/admin/security/password-policy", icon: "🔐", permissions: ["manage-settings"] },
    { label: "Settings", href: "/admin/settings", icon: "⚙️", permissions: ["manage-settings"] },
    { label: "Audit Logs", href: "/admin/audit-logs", icon: "📋", permissions: ["view-audit-logs"] },
  ],

  "HR Officer": [dashboard("HR Officer"), messages, notifications],
  "HR Manager": [dashboard("HR Manager"), messages, notifications],

  "Operations Officer": [
    dashboard("Operations Officer"),
    messages,
    notifications,
    { label: "Contracts", href: "/contracts", icon: "📄", permissions: ["view-contracts"] },
    { label: "Shipments", href: "/shipments", icon: "🚢", permissions: ["view-shipments"] },
    { label: "Export Cases", href: "/exports/cases", icon: "🧾", permissions: ["view-export-cases"] },
    { label: "Warehouse", href: "/warehouse/dashboard", icon: "🏭", permissions: ["view-warehouse-intakes"] },
  ],

  "Operations Manager": [
    dashboard("Operations Manager"),
    messages,
    notifications,
    { label: "Producers", href: "/producers", icon: "🌾", permissions: ["view-producers"] },
    { label: "Buyers", href: "/buyers", icon: "🧑‍💼", permissions: ["view-buyers"] },
    { label: "Contracts", href: "/contracts", icon: "📄", permissions: ["view-contracts"] },
    { label: "Shipments", href: "/shipments", icon: "🚢", permissions: ["view-shipments"] },
    { label: "Export Cases", href: "/exports/cases", icon: "🧾", permissions: ["view-export-cases"] },
    { label: "Sales", href: "/operations/manager/sales/dashboard", icon: "💼", permissions: ["view-contracts"] },
    { label: "Reports", href: "/reports", icon: "📈", permissions: ["view-reports"] },
  ],

  "Finance Officer": [
    dashboard("Finance Officer"),
    messages,
    notifications,
    { label: "Invoices", href: "/finance/invoices", icon: "🧾", permissions: ["view-invoices"] },
    { label: "Payments", href: "/finance/payments", icon: "💳", permissions: ["process-payment"] },
    { label: "Bank", href: "/finance/officer/bank/dashboard", icon: "🏦", permissions: ["process-payment"] },
  ],
  "Finance Manager": [
    dashboard("Finance Manager"),
    messages,
    notifications,
    { label: "Invoices", href: "/finance/invoices", icon: "🧾", permissions: ["view-invoices"] },
    { label: "Payments", href: "/finance/payments", icon: "💳", permissions: ["process-payment"] },
    { label: "Bank", href: "/finance/manager/bank/dashboard", icon: "🏦", permissions: ["process-payment"] },
    { label: "Summary", href: "/finance/summary", icon: "💰", permissions: ["view-reports"] },
    { label: "Reports", href: "/reports", icon: "📈", permissions: ["view-reports"] },
  ],

  "Compliance Officer": [
    dashboard("Compliance Officer"),
    messages,
    notifications,
    { label: "Documents", href: "/compliance/documents", icon: "📋", permissions: ["view-documents"] },
    { label: "Approvals", href: "/compliance/approvals", icon: "✅", permissions: ["verify-document"] },
  ],
  "Compliance Manager": [
    dashboard("Compliance Manager"),
    messages,
    notifications,
    { label: "Documents", href: "/compliance/documents", icon: "📋", permissions: ["view-documents"] },
    { label: "Approvals", href: "/compliance/approvals", icon: "✅", permissions: ["verify-document"] },
    { label: "Regulator Export Cases", href: "/compliance/manager/regulator/export-cases", icon: "👁️", permissions: ["view-export-cases"] },
    { label: "Regulator Export Data", href: "/compliance/manager/regulator/export-data", icon: "🗂️", permissions: ["view-documents"] },
    { label: "Reports", href: "/reports", icon: "📈", permissions: ["view-reports"] },
  ],

  "Logistics Officer": [
    dashboard("Logistics Officer"),
    messages,
    notifications,
    { label: "Shipments", href: "/shipments", icon: "🚢", permissions: ["view-shipments"] },
    { label: "Shipping Ops", href: "/logistics/officer/shipping/dashboard", icon: "🧭", permissions: ["edit-shipment"] },
    { label: "Container Tracking", href: "/logistics/tracking", icon: "📍", permissions: ["view-shipments"] },
    { label: "Ports & Routes", href: "/logistics/ports", icon: "🗺️", permissions: ["view-shipments"] },
    { label: "Export Cases", href: "/exports/cases", icon: "🧾", permissions: ["view-export-cases"] },
  ],
  "Warehouse Officer": [
    dashboard("Warehouse Officer"),
    messages,
    notifications,
    { label: "Warehouse Dashboard", href: "/warehouse/dashboard", icon: "🏭", permissions: ["view-warehouse-intakes"] },
    { label: "Intakes", href: "/warehouse/intakes", icon: "📥", permissions: ["view-warehouse-intakes"] },
    { label: "Batches & QR", href: "/warehouse/batches", icon: "🏷️", permissions: ["view-warehouse-intakes"] },
    { label: "Shrinkage", href: "/warehouse/shrinkage", icon: "📉", permissions: ["view-warehouse-reports"] },
    { label: "Shipments", href: "/shipments", icon: "🚢", permissions: ["view-shipments"] },
  ],

  "Producer (Local Supplier)": [
    dashboard("Producer (Local Supplier)"),
    messages,
    notifications,
    { label: "My Inventory", href: "/producer/inventory", icon: "📦", permissions: ["view-dashboard"] },
    { label: "Production Logs", href: "/producer/production-logs", icon: "📝", permissions: ["view-production-logs"] },
    { label: "Contracts", href: "/contracts", icon: "📄", permissions: ["view-contracts"] },
    { label: "Shipments", href: "/shipments", icon: "🚢", permissions: ["view-shipments"] },
    { label: "Payments", href: "/producer/payments", icon: "💰", permissions: ["view-invoices"] },
  ],
  "Foreign Buyer": [
    dashboard("Foreign Buyer"),
    messages,
    notifications,
    { label: "Marketplace", href: "/buyer/commodities", icon: "🛍️", permissions: ["view-dashboard"] },
    { label: "My Orders", href: "/buyer/orders", icon: "📋", permissions: ["view-contracts"] },
    { label: "Invoices", href: "/buyer/invoices", icon: "🧾", permissions: ["view-invoices"] },
    { label: "Contracts", href: "/contracts", icon: "📄", permissions: ["view-contracts"] },
    { label: "Shipments", href: "/shipments", icon: "🚢", permissions: ["view-shipments"] },
  ],

  "Auditor (Read-only)": [
    dashboard("Auditor (Read-only)"),
    notifications,
    { label: "Reports", href: "/reports", icon: "📈", permissions: ["view-reports"] },
  ],
}
