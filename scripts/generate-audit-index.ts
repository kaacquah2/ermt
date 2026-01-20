/* eslint-disable no-console */
/**
 * Generates code-grounded audit indices:
 * - All app routes + layouts
 * - All API routes + permission strings referenced
 * - RBAC matrix (role -> permissions) computed from runtime helpers
 *
 * Output:
 * - docs/audit/routes.generated.md
 * - docs/audit/apis.generated.md
 * - docs/audit/rbac.generated.md
 */
import fs from "node:fs"
import path from "node:path"

import { ROLES } from "../lib/roles"
import { PERMISSIONS, hasPermission } from "../lib/rbac"

const repoRoot = process.cwd()

const SKIP_DIRS = new Set([
  "node_modules",
  ".next",
  ".git",
  ".cursor",
  "dist",
  "build",
])

function normalizeSlashes(p: string) {
  return p.replaceAll("\\", "/")
}

function walk(dir: string, results: string[]) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const ent of entries) {
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue
      walk(path.join(dir, ent.name), results)
      continue
    }
    results.push(path.join(dir, ent.name))
  }
}

function stripGroupSegments(p: string) {
  // Next route groups: (group) folders do not appear in URL
  return p.replace(/\/\([^/]+\)/g, "")
}

function fileToAppRoutePattern(filePathAbs: string): string | null {
  const rel = normalizeSlashes(path.relative(repoRoot, filePathAbs))
  if (!rel.startsWith("app/")) return null
  if (!rel.endsWith("/page.tsx")) return null

  let route = rel.replace(/^app/, "").replace(/\/page\.tsx$/, "")
  route = stripGroupSegments(route)
  if (route === "") route = "/"
  return route
}

function fileToAppLayoutPattern(filePathAbs: string): string | null {
  const rel = normalizeSlashes(path.relative(repoRoot, filePathAbs))
  if (!rel.startsWith("app/")) return null
  if (!rel.endsWith("/layout.tsx")) return null

  let layoutPath = rel.replace(/^app/, "").replace(/\/layout\.tsx$/, "")
  layoutPath = stripGroupSegments(layoutPath)
  if (layoutPath === "") layoutPath = "/"
  return layoutPath
}

function fileToApiRoutePattern(filePathAbs: string): string | null {
  const rel = normalizeSlashes(path.relative(repoRoot, filePathAbs))
  if (!rel.startsWith("app/api/")) return null
  if (!rel.endsWith("/route.ts")) return null

  let route = rel.replace(/^app/, "").replace(/\/route\.ts$/, "")
  route = stripGroupSegments(route)
  return route
}

function extractPermissionsFromApiSource(sourceText: string): string[] {
  const perms = new Set<string>()
  const rx = /hasPermission\s*\(\s*[^,]+,\s*["']([^"']+)["']\s*\)/g
  let m: RegExpExecArray | null
  while ((m = rx.exec(sourceText))) {
    perms.add(m[1])
  }
  return [...perms].sort()
}

function formatMarkdownList(items: string[]) {
  return items.map((i) => `- \`${i}\``).join("\n")
}

function ensureDir(p: string) {
  fs.mkdirSync(p, { recursive: true })
}

function writeFile(relPath: string, contents: string) {
  const abs = path.join(repoRoot, relPath)
  ensureDir(path.dirname(abs))
  fs.writeFileSync(abs, contents, "utf8")
  console.log(`Wrote ${relPath}`)
}

function main() {
  // Collect app routes/layouts and API routes
  const allFiles: string[] = []
  walk(path.join(repoRoot, "app"), allFiles)

  const pageRoutes = allFiles
    .map((f) => fileToAppRoutePattern(f))
    .filter((v): v is string => !!v)
    .sort()

  const layouts = allFiles
    .map((f) => fileToAppLayoutPattern(f))
    .filter((v): v is string => !!v)
    .sort()

  const apiRoutes = allFiles
    .map((f) => fileToApiRoutePattern(f))
    .filter((v): v is string => !!v)
    .sort()

  // API permission references per handler file
  const apiFiles = allFiles.filter((f) => normalizeSlashes(f).includes("/app/api/") && f.endsWith("route.ts"))
  const apiPermissionIndex: Array<{ route: string; file: string; permissions: string[] }> = []
  for (const fileAbs of apiFiles) {
    const route = fileToApiRoutePattern(fileAbs)
    if (!route) continue
    const rel = normalizeSlashes(path.relative(repoRoot, fileAbs))
    const text = fs.readFileSync(fileAbs, "utf8")
    const perms = extractPermissionsFromApiSource(text)
    apiPermissionIndex.push({ route, file: rel, permissions: perms })
  }
  apiPermissionIndex.sort((a, b) => a.route.localeCompare(b.route))

  // RBAC matrix computed via runtime helper
  const roleMatrix: Array<{ role: string; permissions: string[] }> = []
  for (const role of ROLES) {
    const allowed = PERMISSIONS.filter((p) => hasPermission(role, p))
    roleMatrix.push({ role, permissions: allowed })
  }

  // Write routes index
  writeFile(
    "docs/audit/routes.generated.md",
    [
      "# Routes index (generated)",
      "",
      `Generated: ${new Date().toISOString()}`,
      "",
      "## App pages",
      "",
      `Count: ${pageRoutes.length}`,
      "",
      formatMarkdownList(pageRoutes),
      "",
      "## Layout boundaries",
      "",
      `Count: ${layouts.length}`,
      "",
      formatMarkdownList(layouts),
      "",
    ].join("\n")
  )

  // Write API index
  const apiLines: string[] = [
    "# API index (generated)",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    `Count: ${apiRoutes.length}`,
    "",
    "## Endpoints",
    "",
  ]
  for (const r of apiPermissionIndex) {
    apiLines.push(`- \`${r.route}\``)
    apiLines.push(`  - file: \`${r.file}\``)
    if (r.permissions.length > 0) {
      apiLines.push(`  - permissions: ${r.permissions.map((p) => `\`${p}\``).join(", ")}`)
    } else {
      apiLines.push(`  - permissions: (none detected via static scan)`)
    }
  }
  apiLines.push("")
  writeFile("docs/audit/apis.generated.md", apiLines.join("\n"))

  // Write RBAC matrix
  const rbacLines: string[] = [
    "# RBAC matrix (generated)",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    `Permissions count: ${PERMISSIONS.length}`,
    "",
    "## Permissions (canonical list)",
    "",
    formatMarkdownList([...PERMISSIONS]),
    "",
    "## Role → permissions",
    "",
  ]
  for (const row of roleMatrix) {
    rbacLines.push(`### ${row.role}`)
    rbacLines.push("")
    rbacLines.push(`Count: ${row.permissions.length}`)
    rbacLines.push("")
    rbacLines.push(formatMarkdownList(row.permissions))
    rbacLines.push("")
  }
  writeFile("docs/audit/rbac.generated.md", rbacLines.join("\n"))
}

main()

