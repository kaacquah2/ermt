/**
 * Role-Based Access Control (RBAC) utilities (enterprise edition)
 *
 * Key principles:
 * - Canonical roles come from `lib/roles.ts` (exact labels).
 * - Route authorization is STRICT and URL-driven (route group + role sub-path).
 * - UI permission checks are *defense-in-depth*; backend must enforce too.
 */

import {
  allowedRouteGroupsForRole,
  isUserRole,
  normalizeUserRole,
  roleHomePath,
  type RoleRouteGroup,
  type UserRole,
} from "./roles";

export type { UserRole, RoleRouteGroup } from "./roles";

// Reuse existing permission strings (migrated later into domain-scoped permissions).
export const PERMISSIONS = [
  "view-dashboard",
  "view-tasks",
  "create-task",
  "edit-task",
  "assign-task",
  "complete-task",
  "view-producers",
  "create-producer",
  "edit-producer",
  "delete-producer",
  "view-buyers",
  "create-buyer",
  "view-contracts",
  "create-contract",
  "edit-contract",
  "delete-contract",
  "approve-contract",
  "view-shipments",
  "create-shipment",
  "edit-shipment",
  "view-invoices",
  "create-invoice",
  "edit-invoice",
  "process-payment",
  "view-documents",
  "upload-document",
  "verify-document",
  "view-messages",
  "send-message",
  "send-email",
  "view-reports",
  "view-audit-logs",
  "view-notifications",
  "manage-users",
  "manage-settings",
  "manage-kyc",
  // Producer production logs
  "view-production-logs",
  "create-production-log",
  "edit-production-log",
  "delete-production-log",
  // Warehouse
  "view-warehouses",
  "manage-warehouses",
  "view-warehouse-intakes",
  "create-warehouse-intake",
  "edit-warehouse-intake",
  "create-weighbridge-record",
  "create-warehouse-batch",
  "edit-warehouse-batch",
  "link-batch-shipment",
  "create-batch-adjustment",
  "view-warehouse-reports",
  // Export cases
  "view-export-cases",
  "create-export-case",
  "edit-export-case",
  "complete-export-case-step",
  "create-customs-declaration",
  // Alerts / monitoring
  "run-alerts",
  // HR (new)
  "view-hr",
  "manage-hr",
  "approve-leave",
  "assign-roles",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL_PERMISSIONS = PERMISSIONS;

const rolePermissions: Record<UserRole, readonly Permission[]> = {
  "Super Admin": ALL_PERMISSIONS,

  // System administration (not business operations UI)
  "System Admin": [
    "view-dashboard",
    "view-notifications",
    "view-audit-logs",
    "manage-users",
    "manage-settings",
    "run-alerts",
  ],

  // HR
  "HR Officer": ["view-dashboard", "view-notifications", "view-hr", "manage-hr", "assign-roles", "manage-users"],
  "HR Manager": [
    "view-dashboard",
    "view-notifications",
    "view-hr",
    "manage-hr",
    "assign-roles",
    "manage-users",
    "approve-leave",
  ],

  // Operations
  "Operations Officer": [
    "view-dashboard",
    "view-notifications",
    "view-contracts",
    "create-contract",
    "edit-contract",
    "view-shipments",
    "create-shipment",
    "edit-shipment",
    "view-export-cases",
    "create-export-case",
    "edit-export-case",
    "complete-export-case-step",
    "create-customs-declaration",
    "view-documents",
    "upload-document",
    "view-messages",
    "send-message",
  ],
  "Operations Manager": [
    "view-dashboard",
    "view-notifications",
    "view-contracts",
    "create-contract",
    "edit-contract",
    "approve-contract",
    "view-shipments",
    "create-shipment",
    "edit-shipment",
    "view-export-cases",
    "create-export-case",
    "edit-export-case",
    "complete-export-case-step",
    "create-customs-declaration",
    "view-documents",
    "upload-document",
    "view-reports",
    "run-alerts",
    "view-messages",
    "send-message",
  ],

  // Finance
  "Finance Officer": [
    "view-dashboard",
    "view-notifications",
    "view-invoices",
    "create-invoice",
    "edit-invoice",
    "process-payment",
    "view-contracts",
    "view-reports",
    "view-messages",
    "send-message",
  ],
  "Finance Manager": [
    "view-dashboard",
    "view-notifications",
    "view-invoices",
    "create-invoice",
    "edit-invoice",
    "process-payment",
    "approve-contract",
    "view-contracts",
    "view-reports",
    "view-audit-logs",
    "view-messages",
    "send-message",
  ],

  // Compliance
  "Compliance Officer": [
    "view-dashboard",
    "view-notifications",
    "view-documents",
    "upload-document",
    "verify-document",
    "view-audit-logs",
    "view-export-cases",
    "view-contracts",
    "view-shipments",
    "view-messages",
    "send-message",
  ],
  "Compliance Manager": [
    "view-dashboard",
    "view-notifications",
    "view-documents",
    "upload-document",
    "verify-document",
    "view-audit-logs",
    "view-export-cases",
    "view-contracts",
    "view-shipments",
    "view-reports",
    "view-messages",
    "send-message",
  ],

  // Logistics
  "Logistics Officer": [
    "view-dashboard",
    "view-notifications",
    "view-shipments",
    "create-shipment",
    "edit-shipment",
    "view-export-cases",
    "view-documents",
    "upload-document",
    "view-messages",
    "send-message",
  ],
  "Warehouse Officer": [
    "view-dashboard",
    "view-notifications",
    "view-warehouse-intakes",
    "create-warehouse-intake",
    "edit-warehouse-intake",
    "create-weighbridge-record",
    "create-warehouse-batch",
    "edit-warehouse-batch",
    "link-batch-shipment",
    "create-batch-adjustment",
    "view-warehouse-reports",
    "view-shipments",
    "view-documents",
    "upload-document",
    "view-messages",
    "send-message",
  ],

  // External portals
  "Producer (Local Supplier)": [
    "view-dashboard",
    "view-notifications",
    "view-production-logs",
    "create-production-log",
    "edit-production-log",
    "delete-production-log",
    "view-contracts",
    "view-shipments",
    "view-invoices",
    "view-documents",
    "view-messages",
    "send-message",
  ],
  "Foreign Buyer": [
    "view-dashboard",
    "view-notifications",
    "view-contracts",
    "view-shipments",
    "view-invoices",
    "view-documents",
    "view-messages",
    "send-message",
  ],

  // Audit (read-only)
  "Auditor (Read-only)": [
    "view-dashboard",
    "view-notifications",
    "view-reports",
    "view-audit-logs",
    "view-contracts",
    "view-shipments",
    "view-invoices",
    "view-documents",
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return (rolePermissions[role] || []).includes(permission);
}

/**
 * Convert unknown string into a canonical UserRole (or null).
 */
export function parseUserRole(role: unknown): UserRole | null {
  return normalizeUserRole(role);
}

function routeGroupFromPath(path: string): RoleRouteGroup | null {
  const seg = path.split("?")[0].split("#")[0].split("/")[1] || "";
  if (
    seg === "admin" ||
    seg === "hr" ||
    seg === "operations" ||
    seg === "finance" ||
    seg === "compliance" ||
    seg === "logistics" ||
    seg === "producer" ||
    seg === "buyer" ||
    seg === "auditor"
  ) {
    return seg;
  }
  return null;
}

/**
 * STRICT role-based route access.
 *
 * This enforces that each role lives inside its own URL space. Example:
 * - HR Officer: `/hr/officer/**`
 * - HR Manager: `/hr/manager/**`
 */
export function canAccessRoute(role: UserRole, path: string): boolean {
  // Public routes
  if (
    path === "/" ||
    path.startsWith("/login") ||
    path.startsWith("/auth/") ||
    path.startsWith("/api/auth/") ||
    path.startsWith("/_next/") ||
    path.startsWith("/favicon") ||
    path.startsWith("/icon") ||
    path.startsWith("/apple-icon")
  ) {
    return true;
  }

  // If this is a governed route group, enforce membership.
  const group = routeGroupFromPath(path);
  if (group) {
    const allowedGroups = allowedRouteGroupsForRole(role);
    if (!allowedGroups.includes(group)) return false;

    // Per-role sub-path isolation (prevents managers from seeing officer UI, etc.)
    const p = path.split("?")[0];
    // Allow route-group root (redirect shims live here).
    if (p === `/${group}`) return true;

    const rules: Array<{ prefix: string; allowed: readonly UserRole[] }> = [
      { prefix: "/admin/super", allowed: ["Super Admin"] },
      { prefix: "/admin/system", allowed: ["System Admin"] },
      { prefix: "/hr/officer", allowed: ["HR Officer"] },
      { prefix: "/hr/manager", allowed: ["HR Manager"] },
      { prefix: "/operations/officer", allowed: ["Operations Officer"] },
      { prefix: "/operations/manager", allowed: ["Operations Manager"] },
      { prefix: "/finance/officer", allowed: ["Finance Officer"] },
      { prefix: "/finance/manager", allowed: ["Finance Manager"] },
      { prefix: "/compliance/officer", allowed: ["Compliance Officer"] },
      { prefix: "/compliance/manager", allowed: ["Compliance Manager"] },
      { prefix: "/logistics/officer", allowed: ["Logistics Officer"] },
      { prefix: "/logistics/warehouse", allowed: ["Warehouse Officer"] },
      { prefix: "/producer", allowed: ["Producer (Local Supplier)"] },
      { prefix: "/buyer", allowed: ["Foreign Buyer"] },
      { prefix: "/auditor", allowed: ["Auditor (Read-only)"] },
    ];

    for (const r of rules) {
      if (p === r.prefix || p.startsWith(r.prefix + "/")) {
        // Super Admin can troubleshoot inside other spaces without changing those users' UI defaults.
        if (role === "Super Admin") return true;
        return r.allowed.includes(role);
      }
    }

    // If it's inside a governed group but doesn't match a role sub-path yet,
    // allow access for members of the route group. Per-role subspace isolation
    // is enforced above (e.g. managers vs officers).
    return true;
  }

  // Non-governed legacy routes: temporarily allow (they will be converted into redirects).
  return true;
}

export function roleDefaultRedirect(role: UserRole): string {
  return roleHomePath(role);
}

/**
 * Approval limits are part of dual-control/financial governance.
 * Role limits can be overridden per-user via `users.approvalLimit`.
 *
 * Returns:
 * - `null` for unlimited
 * - number for max value
 */
export function getApprovalLimit(role: UserRole): number | null {
  switch (role) {
    case "Super Admin":
      return null;
    case "Operations Manager":
      return 1_000_000;
    case "Finance Manager":
      return 1_500_000;
    case "Finance Officer":
      return 500_000;
    case "Compliance Manager":
      return 1_000_000;
    case "Compliance Officer":
      return 500_000;
    default:
      return 0;
  }
}

export function canApproveContract(
  role: UserRole,
  contractValue: number,
  userApprovalLimit?: number | null
): boolean {
  if (!hasPermission(role, "approve-contract")) return false;
  const roleLimit = getApprovalLimit(role);
  const effectiveLimit = userApprovalLimit ?? roleLimit;
  if (effectiveLimit === null) return true;
  return contractValue <= effectiveLimit;
}

export function getRequiredApprovalDepartments(): string[] {
  // This remains a workflow constant (ops + finance + compliance).
  return ["operations", "finance", "compliance"];
}