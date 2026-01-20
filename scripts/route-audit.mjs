/* eslint-disable no-console */
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

const SCAN_EXTS = new Set([".ts", ".tsx", ".js", ".jsx"]);
const SOURCE_DIRS = ["app", "components", "hooks", "lib", "server"];

function existsDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function walk(dir, results) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    // Skip typical large/irrelevant dirs
    if (ent.isDirectory()) {
      if (
        ent.name === "node_modules" ||
        ent.name === ".next" ||
        ent.name === ".git" ||
        ent.name === ".cursor" ||
        ent.name === "dist" ||
        ent.name === "build"
      ) {
        continue;
      }
      walk(path.join(dir, ent.name), results);
      continue;
    }

    const ext = path.extname(ent.name);
    if (SCAN_EXTS.has(ext)) {
      results.push(path.join(dir, ent.name));
    }
  }
}

function normalizeSlashes(p) {
  return p.replaceAll("\\", "/");
}

function stripGroupSegments(p) {
  // Next route groups: (group) folders do not appear in URL
  return p.replace(/\/\([^/]+\)/g, "");
}

function fileToRoutePattern(filePath) {
  // filePath: absolute
  const rel = normalizeSlashes(path.relative(repoRoot, filePath));
  if (!rel.startsWith("app/")) return null;

  // Only pages and route handlers
  if (!rel.endsWith("/page.tsx") && !rel.endsWith("/route.ts")) return null;

  let route = rel
    .replace(/^app/, "")
    .replace(/\/page\.tsx$/, "")
    .replace(/\/route\.ts$/, "");

  route = stripGroupSegments(route);
  if (route === "") route = "/";
  return route;
}

function routePatternToRegex(pattern) {
  // Convert Next route patterns into a matcher for literal URLs.
  // Examples:
  //  /users/[id] -> ^/users/[^/]+$
  //  /api/auth/[...nextauth] -> ^/api/auth/.*$
  //  / -> ^/$
  if (pattern === "/") return /^\/$/;

  const segments = pattern.split("/").filter(Boolean);
  const rxSegments = segments.map((seg) => {
    // Catch-all: [...param]
    if (/^\[\.\.\.[^\]]+\]$/.test(seg)) return ".*";
    // Dynamic segment: [param]
    if (/^\[[^\]]+\]$/.test(seg)) return "[^/]+";
    // Static
    return seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  });

  return new RegExp("^/" + rxSegments.join("/") + "$");
}

function stripQueryAndHash(url) {
  return url.split("?")[0].split("#")[0];
}

function extractTargetsFromSource(text) {
  // Grab common patterns:
  // - href="/x"
  // - href={'/x'}
  // - href: "/x" (nav/action objects)
  // - router.push("/x")
  // - redirect("/x")
  // - fetch("/api/x")
  // - fetch('/api/x')
  // This is a best-effort static scan for *literal* targets.
  const results = [];

  const regexes = [
    /\bhref\s*=\s*["'](\/[^"']+)["']/g,
    /\bhref\s*=\s*\{\s*["'](\/[^"']+)["']\s*\}/g,
    /\bhref\s*:\s*["'](\/[^"']+)["']/g,
    /\brouter\.push\s*\(\s*["'](\/[^"']+)["']\s*\)/g,
    /\bredirect\s*\(\s*["'](\/[^"']+)["']\s*\)/g,
    /\bfetch\s*\(\s*["'](\/api\/[^"']+)["']/g,
    /\bnew\s+EventSource\s*\(\s*["'](\/api\/[^"']+)["']/g,
  ];

  for (const rx of regexes) {
    let m;
    while ((m = rx.exec(text))) {
      results.push(m[1]);
    }
  }

  return results;
}

function classifyTarget(t) {
  const u = stripQueryAndHash(t);
  if (u.startsWith("/api/")) return "api";
  return "page";
}

function main() {
  // 1) Build route registry from filesystem
  const routeFiles = [];
  walk(path.join(repoRoot, "app"), routeFiles);
  const patterns = routeFiles
    .map((f) => fileToRoutePattern(f))
    .filter(Boolean);

  const pagePatterns = patterns.filter((p) => !p.startsWith("/api/"));
  const apiPatterns = patterns.filter((p) => p.startsWith("/api/"));

  const pageMatchers = pagePatterns.map((p) => ({ pattern: p, rx: routePatternToRegex(p) }));
  const apiMatchers = apiPatterns.map((p) => ({ pattern: p, rx: routePatternToRegex(p) }));

  // 2) Scan sources for literal targets
  const sources = [];
  for (const d of SOURCE_DIRS) {
    const abs = path.join(repoRoot, d);
    if (existsDir(abs)) walk(abs, sources);
  }

  const seen = new Map(); // target -> Set(files)
  for (const f of sources) {
    const text = fs.readFileSync(f, "utf8");
    const targets = extractTargetsFromSource(text);
    for (const t of targets) {
      if (!seen.has(t)) seen.set(t, new Set());
      seen.get(t).add(normalizeSlashes(path.relative(repoRoot, f)));
    }
  }

  // 3) Match and report missing
  const missingPages = [];
  const missingApis = [];

  for (const [t, files] of seen.entries()) {
    const u = stripQueryAndHash(t);
    const kind = classifyTarget(t);

    if (kind === "api") {
      const ok = apiMatchers.some((m) => m.rx.test(u));
      if (!ok) missingApis.push({ target: t, files: [...files] });
    } else {
      const ok =
        // allow public assets and non-page paths we intentionally don't render
        u.startsWith("/_next/") ||
        u.startsWith("/favicon") ||
        u.startsWith("/icon") ||
        u.startsWith("/apple-icon") ||
        pageMatchers.some((m) => m.rx.test(u));
      if (!ok) missingPages.push({ target: t, files: [...files] });
    }
  }

  missingPages.sort((a, b) => a.target.localeCompare(b.target));
  missingApis.sort((a, b) => a.target.localeCompare(b.target));

  console.log("== Route audit ==");
  console.log(`Pages declared: ${pagePatterns.length}`);
  console.log(`API routes declared: ${apiPatterns.length}`);
  console.log(`Literal targets found: ${seen.size}`);
  console.log("");

  console.log(`Missing page targets: ${missingPages.length}`);
  for (const m of missingPages) {
    console.log(`- ${m.target}`);
    for (const f of m.files.slice(0, 5)) console.log(`    from: ${f}`);
    if (m.files.length > 5) console.log(`    ... +${m.files.length - 5} more`);
  }
  console.log("");

  console.log(`Missing API targets: ${missingApis.length}`);
  for (const m of missingApis) {
    console.log(`- ${m.target}`);
    for (const f of m.files.slice(0, 5)) console.log(`    from: ${f}`);
    if (m.files.length > 5) console.log(`    ... +${m.files.length - 5} more`);
  }
}

main();

