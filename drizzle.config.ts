import { defineConfig } from 'drizzle-kit';
import fs from 'node:fs';
import path from 'node:path';

function parseDotenvFile(contents: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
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
      // ignore
    }
  }
}

loadEnvFromDotfiles();

export default defineConfig({
  schema: './lib/db/schema.ts',
  out: './lib/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
