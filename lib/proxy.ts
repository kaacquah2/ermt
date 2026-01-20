import "server-only"

import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';

// Get the database URL from environment variables
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is not set');
}

// Create the Neon HTTP client (works with serverless/edge environments)
const sql = neon(connectionString);

// Create and export the Drizzle database instance
export const db = drizzle(sql);
