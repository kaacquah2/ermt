# Audit artifacts

This folder contains **code-grounded indices** and a **narrative audit report**.

## Generate indices

From the repo root:

```bash
npx tsx scripts/generate-audit-index.ts
```

Outputs:
- `routes.generated.md`: all `app/**/page.tsx` routes + layout boundaries
- `apis.generated.md`: all `app/api/**/route.ts` routes + detected permission strings (best-effort static scan)
- `rbac.generated.md`: canonical permission list + role → permissions matrix (computed using `hasPermission()`)

## Narrative report

- `SYSTEM_AUDIT_REPORT.md`: enterprise audit findings and risk notes, referencing the indices above.

