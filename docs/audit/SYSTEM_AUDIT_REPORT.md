# System Audit Report (Enterprise)

Generated: 2026-01-19

This report is **strictly grounded in the current codebase** under `export-trade-platform/` and is intended to be used as an **enterprise audit trail** for safe incremental refactors.

## Executive summary

- **Architecture**: Next.js 16 + React 19 + NextAuth v5 (Credentials) + Drizzle ORM (Postgres/Neon). Auth is enforced at the request boundary via [`proxy.ts`](../../proxy.ts) and inside API routes via `hasPermission()` checks using [`lib/rbac.ts`](../../lib/rbac.ts).\n+- **Strengths**:\n+  - Canonical **15 enterprise roles** exist end-to-end (DB enum + NextAuth session/JWT typing + permission checks).\n+  - **Workflow primitives** exist in schema for contracts, export cases (Ghana export steps), warehouse intake/batching/adjustments, dual-control (four-eyes).\n+  - UI has standardized primitives (`EnhancedTable`, skeletons, empty/error states).\n+- **High-risk gaps found** (must be fixed safely):\n+  - **Non-canonical route groups** exist (`/regulator/*`, `/bank/*`, `/shipping-company/*`, `/sales/*`) and are currently outside strict `canAccessRoute()` governance. These are reachable unless specifically blocked.\n+  - **Navigation configuration** uses legacy role keys (e.g. `finance-officer`, `it-admin`), while the session role is canonical labels (e.g. `Finance Officer`, `System Admin`). This can cause incorrect/empty navigation and inconsistent UX.\n+  - **Workflow engine** uses legacy role slugs (e.g. `compliance-officer`) inconsistent with canonical role labels.\n+  - Build config currently disables TypeScript build safety (`ignoreBuildErrors: true` in `next.config.mjs`).\n+\n+This repo already contains a strong “enterprise skeleton”; the most important work is **consistency** (one role model everywhere) and **tightening boundaries** (route governance + audit logging).\n+
## System map (as implemented)

```mermaid
flowchart TD
  Browser[BrowserUI] --> Proxy[proxy.ts_RequestBoundary]
  Proxy --> AppRoutes[app_RSC_Pages_Layouts]
  Browser --> ApiRoutes[app_api_RouteHandlers]
  AppRoutes --> Auth[lib_auth_NextAuth]
  ApiRoutes --> Auth
  ApiRoutes --> RBAC[lib_rbac_hasPermission_canAccessRoute]
  ApiRoutes --> DB[lib_db_schema_drizzle]
  ApiRoutes --> Audit[lib_audit_createAuditLog]
```

## Code-grounded indices (generated)

Run:

```bash
npx tsx scripts/generate-audit-index.ts
```

Outputs:
- `docs/audit/routes.generated.md` (all page + layout routes)
- `docs/audit/apis.generated.md` (all API routes + permissions referenced)
- `docs/audit/rbac.generated.md` (role → permissions matrix derived from runtime RBAC helpers)

## RBAC (what exists today)

- **Canonical roles**: [`lib/roles.ts`](../../lib/roles.ts) defines the single source of truth.\n+- **Route governance**: [`lib/rbac.ts`](../../lib/rbac.ts) enforces strict route-group access and per-role subspace isolation.\n+- **Request-boundary enforcement**: [`proxy.ts`](../../proxy.ts) uses `canAccessRoute()` to redirect users away from unauthorized spaces.\n+- **API enforcement**: most `app/api/**/route.ts` handlers call `hasPermission(context.userRole, ...)`.\n+\n+Key observations:\n+- The strict governance is implemented for these route groups: `admin`, `hr`, `operations`, `finance`, `compliance`, `logistics`, `producer`, `buyer`, `auditor`.\n+- Any route outside those groups is treated as “non-governed legacy route” by `canAccessRoute()` (currently allowed).\n+\n+This is why `/regulator/*`, `/bank/*`, `/shipping-company/*`, `/sales/*` are considered a **role leakage risk** until re-homed or explicitly governed.\n+
## Data model & workflow primitives (Ghana export alignment)

The schema in [`lib/db/schema.ts`](../../lib/db/schema.ts) includes enterprise workflow primitives:\n+- **Contracts** (`contract_status`): `draft → pending → active → shipped → completed/cancelled`.\n+- **Contract approvals** (`contract_approvals`, `approval_status`): multi-department approvals (ops/finance/compliance) are represented.\n+- **Export cases** (`export_cases`, `export_case_steps`): aligns to Ghana export steps via enums:\n+  - `registration_verification`\n+  - `contract_validation`\n+  - `permits_certificates_checklist`\n+  - `customs_declaration`\n+  - `port_shipping_clearance`\n+  - `final_export_release_gate`\n+- **Customs declarations**: dedicated table with ICUMS-style payload fields and statuses.\n+- **Warehouse workflow**: intake → weighbridge → batches (QR payload) → shipment allocation → batch adjustments (e.g., shrinkage).\n+- **Dual control**: DB-backed `dual_control_requests` and `DualControlAction` primitives in [`lib/dual-control.ts`](../../lib/dual-control.ts).\n+- **Audit logs**: `audit_logs` table and write helper in [`lib/audit.ts`](../../lib/audit.ts).\n+\n+Ghana-specific compliance checklist logic exists in [`lib/ghana/export-checklist.ts`](../../lib/ghana/export-checklist.ts).\n+
## UI/UX audit highlights (code-grounded)

- **Good standardization**: shared primitives exist (skeletons, empty/error states, `EnhancedTable`).\n+- **Risky inconsistency**: some pages enforce roles client-side (e.g. `/regulator/*`), while other areas enforce via server layouts and route boundary checks.\n+- **Navigation risk**: sidebar uses a navigation config keyed by legacy role slugs; session roles are canonical labels.\n+- **Button styling drift**: some pages apply manual color classes on top of the shared `Button` variants (e.g. custom green/blue in the shipping company dashboard). This causes inconsistent UI across modules.\n+\n+These are addressed in the safe refactor steps that follow.\n+
## Security & compliance audit highlights (code-grounded)

- **Authentication**: Credentials provider with bcrypt; account lockouts and password state handling are implemented in [`lib/auth.ts`](../../lib/auth.ts).\n+- **Session & device tracking**: DB-backed sessions/devices plus idle timeout enforcement in [`lib/session-manager.ts`](../../lib/session-manager.ts).\n+- **Audit logging**: helper exists, but must be consistently applied across sensitive API routes (safe to add because it is non-throwing).\n+- **Type/build safety**: `next.config.mjs` currently ignores TS build errors; this must be reversed after we clean up types.\n+
