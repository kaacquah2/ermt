/**
 * Canonical enterprise roles (DO NOT CHANGE without governance).
 *
 * These role labels are implemented EXACTLY as provided in requirements.
 * They are the single source of truth for:
 * - UI routing (role → route group/home)
 * - Layout selection
 * - Frontend permission gating
 * - Backend authorization
 */

export const ROLES = [
  "Super Admin",
  "System Admin",
  "HR Officer",
  "HR Manager",
  "Operations Officer",
  "Operations Manager",
  "Finance Officer",
  "Finance Manager",
  "Compliance Officer",
  "Compliance Manager",
  "Logistics Officer",
  "Warehouse Officer",
  "Producer (Local Supplier)",
  "Foreign Buyer",
  "Auditor (Read-only)",
] as const;

export type UserRole = (typeof ROLES)[number];

export type RoleRouteGroup =
  | "admin"
  | "hr"
  | "operations"
  | "finance"
  | "compliance"
  | "logistics"
  | "producer"
  | "buyer"
  | "auditor";

export type Department =
  | "Administration"
  | "HR"
  | "Operations"
  | "Finance"
  | "Compliance"
  | "Logistics"
  | "Warehouse"
  | "Producers"
  | "Buyers"
  | "Audit";

export type SecurityLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/**
 * Legacy → canonical role aliases.
 *
 * Notes:
 * - The application governance uses *canonical* role labels only (see `ROLES`).
 * - Aliases exist to safely handle historical values used in earlier iterations
 *   (e.g. UI slugs like `finance-officer`) without privilege escalation.
 */
const ROLE_ALIASES: Record<string, UserRole> = {
  "super-admin": "Super Admin",
  "system-admin": "System Admin",
  "it-admin": "System Admin",
  "hr-officer": "HR Officer",
  "hr-manager": "HR Manager",
  "operations-officer": "Operations Officer",
  "operations-manager": "Operations Manager",
  "finance-officer": "Finance Officer",
  "finance-manager": "Finance Manager",
  "compliance-officer": "Compliance Officer",
  "compliance-manager": "Compliance Manager",
  "logistics-officer": "Logistics Officer",
  "warehouse-officer": "Warehouse Officer",
  producer: "Producer (Local Supplier)",
  "producer-local-supplier": "Producer (Local Supplier)",
  buyer: "Foreign Buyer",
  "foreign-buyer": "Foreign Buyer",
  auditor: "Auditor (Read-only)",
  "auditor-read-only": "Auditor (Read-only)",
};

/**
 * Normalize a role-like value into a canonical `UserRole`.
 */
export function normalizeUserRole(value: unknown): UserRole | null {
  if (isUserRole(value)) return value;
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase();
  return ROLE_ALIASES[key] ?? null;
}

export function roleRouteGroup(role: UserRole): RoleRouteGroup {
  switch (role) {
    case "Super Admin":
    case "System Admin":
      return "admin";
    case "HR Officer":
    case "HR Manager":
      return "hr";
    case "Operations Officer":
    case "Operations Manager":
      return "operations";
    case "Finance Officer":
    case "Finance Manager":
      return "finance";
    case "Compliance Officer":
    case "Compliance Manager":
      return "compliance";
    case "Logistics Officer":
    case "Warehouse Officer":
      return "logistics";
    case "Producer (Local Supplier)":
      return "producer";
    case "Foreign Buyer":
      return "buyer";
    case "Auditor (Read-only)":
      return "auditor";
  }
}

export function roleDepartment(role: UserRole): Department {
  switch (role) {
    case "Super Admin":
    case "System Admin":
      return "Administration";
    case "HR Officer":
    case "HR Manager":
      return "HR";
    case "Operations Officer":
    case "Operations Manager":
      return "Operations";
    case "Finance Officer":
    case "Finance Manager":
      return "Finance";
    case "Compliance Officer":
    case "Compliance Manager":
      return "Compliance";
    case "Logistics Officer":
      return "Logistics";
    case "Warehouse Officer":
      return "Warehouse";
    case "Producer (Local Supplier)":
      return "Producers";
    case "Foreign Buyer":
      return "Buyers";
    case "Auditor (Read-only)":
      return "Audit";
  }
}

export function roleSecurityLevel(role: UserRole): SecurityLevel {
  switch (role) {
    case "Super Admin":
      return "CRITICAL";
    case "System Admin":
      return "HIGH";
    case "Finance Manager":
    case "Compliance Manager":
      return "HIGH";
    case "Finance Officer":
    case "Compliance Officer":
      return "HIGH";
    case "Operations Manager":
    case "HR Manager":
      return "MEDIUM";
    case "Operations Officer":
    case "HR Officer":
    case "Logistics Officer":
    case "Warehouse Officer":
      return "MEDIUM";
    case "Auditor (Read-only)":
      return "HIGH";
    case "Producer (Local Supplier)":
    case "Foreign Buyer":
      return "LOW";
  }
}

/**
 * Role → landing dashboard route.
 *
 * Note: we intentionally keep per-role dashboards distinct in the URL space.
 */
export function roleHomePath(role: UserRole): string {
  switch (role) {
    case "Super Admin":
      return "/admin/super/dashboard";
    case "System Admin":
      return "/admin/system/dashboard";
    case "HR Officer":
      return "/hr/officer/dashboard";
    case "HR Manager":
      return "/hr/manager/dashboard";
    case "Operations Officer":
      return "/operations/officer/dashboard";
    case "Operations Manager":
      return "/operations/manager/dashboard";
    case "Finance Officer":
      return "/finance/officer/dashboard";
    case "Finance Manager":
      return "/finance/manager/dashboard";
    case "Compliance Officer":
      return "/compliance/officer/dashboard";
    case "Compliance Manager":
      return "/compliance/manager/dashboard";
    case "Logistics Officer":
      return "/logistics/officer/dashboard";
    case "Warehouse Officer":
      return "/logistics/warehouse/dashboard";
    case "Producer (Local Supplier)":
      return "/producer/dashboard";
    case "Foreign Buyer":
      return "/buyer/dashboard";
    case "Auditor (Read-only)":
      return "/auditor/dashboard";
  }
}

/**
 * Role → allowed top-level route groups (for strict URL authorization).
 */
export function allowedRouteGroupsForRole(role: UserRole): readonly RoleRouteGroup[] {
  switch (role) {
    case "Super Admin":
      return [
        "admin",
        "hr",
        "operations",
        "finance",
        "compliance",
        "logistics",
        "producer",
        "buyer",
        "auditor",
      ] as const;
    case "System Admin":
      return ["admin"] as const;
    case "HR Officer":
    case "HR Manager":
      return ["hr"] as const;
    case "Operations Officer":
    case "Operations Manager":
      return ["operations", "logistics"] as const;
    case "Finance Officer":
    case "Finance Manager":
      return ["finance"] as const;
    case "Compliance Officer":
    case "Compliance Manager":
      return ["compliance"] as const;
    case "Logistics Officer":
    case "Warehouse Officer":
      return ["logistics"] as const;
    case "Producer (Local Supplier)":
      return ["producer"] as const;
    case "Foreign Buyer":
      return ["buyer"] as const;
    case "Auditor (Read-only)":
      return ["auditor"] as const;
  }
}

