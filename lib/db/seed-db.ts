import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Seed/CLI-safe database client.
 *
 * IMPORTANT:
 * - Do NOT import `lib/proxy.ts` here because it imports `server-only`,
 *   which will throw when running under plain Node (e.g. `tsx scripts/seed.ts`).
 * - This client is intended for scripts only.
 */
function parseDotenvFile(contents: string): Record<string, string> {
  const out: Record<string, string> = {};

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;

    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();

    // Remove surrounding quotes if present
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key) out[key] = value;
  }

  return out;
}

function loadEnvFromDotfiles() {
  // Only load if DATABASE_URL isn't already provided
  if (process.env.DATABASE_URL) return;

  const root = process.cwd();
  const candidates = ['.env.local', '.env'].map((f) => path.join(root, f));

  for (const filePath of candidates) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const contents = fs.readFileSync(filePath, 'utf8');
      const parsed = parseDotenvFile(contents);
      for (const [k, v] of Object.entries(parsed)) {
        if (process.env[k] === undefined) process.env[k] = v;
      }
      if (process.env.DATABASE_URL) return;
    } catch {
      // ignore and try next
    }
  }
}

loadEnvFromDotfiles();

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is not set');
}

const sql = neon(connectionString);
export const db = drizzle(sql);

