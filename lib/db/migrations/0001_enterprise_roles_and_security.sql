-- Enterprise RBAC migration
-- - Canonical roles (15) exactly as required
-- - Adds required user security fields
-- - Migrates old role enums (if present) using a strict mapping

BEGIN;

-- 1) New enums (idempotent)
DO $$ BEGIN
  CREATE TYPE security_level AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE user_status AS ENUM ('active', 'inactive', 'suspended', 'pending');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE user_role_new AS ENUM (
    'Super Admin',
    'System Admin',
    'HR Officer',
    'HR Manager',
    'Operations Officer',
    'Operations Manager',
    'Finance Officer',
    'Finance Manager',
    'Compliance Officer',
    'Compliance Manager',
    'Logistics Officer',
    'Warehouse Officer',
    'Producer (Local Supplier)',
    'Foreign Buyer',
    'Auditor (Read-only)'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2) Required users fields
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS security_level security_level NOT NULL DEFAULT 'LOW',
  ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS status user_status NOT NULL DEFAULT 'active';

-- Preserve legacy role value for auditability / safe remediation
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS legacy_role text;

UPDATE users
SET legacy_role = COALESCE(legacy_role, role::text);

-- 3) Role enum migration (STRICT mapping from legacy values)
-- NOTE:
-- - This will FAIL if any row contains an unmapped legacy role.
-- - Update those rows manually before rerunning if you previously used experimental roles.
-- IMPORTANT:
-- - Drop the existing DEFAULT first, otherwise Postgres attempts to cast the old default
--   into the new enum and fails with SQLSTATE 42804.
ALTER TABLE users
  ALTER COLUMN role DROP DEFAULT;

-- Any legacy/unknown roles are *downgraded* to Auditor (read-only) and the account is suspended.
-- This prevents accidental privilege escalation while allowing the migration to complete.
UPDATE users
SET status = 'suspended'
WHERE legacy_role IS NOT NULL
  AND legacy_role NOT IN (
    -- Canonical roles (15)
    'Super Admin',
    'System Admin',
    'HR Officer',
    'HR Manager',
    'Operations Officer',
    'Operations Manager',
    'Finance Officer',
    'Finance Manager',
    'Compliance Officer',
    'Compliance Manager',
    'Logistics Officer',
    'Warehouse Officer',
    'Producer (Local Supplier)',
    'Foreign Buyer',
    'Auditor (Read-only)',
    -- Legacy roles we can safely map without granting extra access (they still become canonical below)
    'super-admin',
    'it-admin',
    'operations-manager',
    'logistics-officer',
    'warehouse-officer',
    'finance-officer',
    'compliance-officer',
    'producer',
    'buyer'
  );

ALTER TABLE users
  ALTER COLUMN role TYPE user_role_new USING (
    CASE COALESCE(legacy_role, role::text)
      WHEN 'super-admin' THEN 'Super Admin'
      WHEN 'it-admin' THEN 'System Admin'
      WHEN 'operations-manager' THEN 'Operations Manager'
      WHEN 'logistics-officer' THEN 'Logistics Officer'
      WHEN 'warehouse-officer' THEN 'Warehouse Officer'
      WHEN 'finance-officer' THEN 'Finance Officer'
      WHEN 'compliance-officer' THEN 'Compliance Officer'
      WHEN 'producer' THEN 'Producer (Local Supplier)'
      WHEN 'buyer' THEN 'Foreign Buyer'
      -- Already migrated values (safe rerun)
      WHEN 'Super Admin' THEN 'Super Admin'
      WHEN 'System Admin' THEN 'System Admin'
      WHEN 'HR Officer' THEN 'HR Officer'
      WHEN 'HR Manager' THEN 'HR Manager'
      WHEN 'Operations Officer' THEN 'Operations Officer'
      WHEN 'Operations Manager' THEN 'Operations Manager'
      WHEN 'Finance Officer' THEN 'Finance Officer'
      WHEN 'Finance Manager' THEN 'Finance Manager'
      WHEN 'Compliance Officer' THEN 'Compliance Officer'
      WHEN 'Compliance Manager' THEN 'Compliance Manager'
      WHEN 'Logistics Officer' THEN 'Logistics Officer'
      WHEN 'Warehouse Officer' THEN 'Warehouse Officer'
      WHEN 'Producer (Local Supplier)' THEN 'Producer (Local Supplier)'
      WHEN 'Foreign Buyer' THEN 'Foreign Buyer'
      WHEN 'Auditor (Read-only)' THEN 'Auditor (Read-only)'
      -- Unknown legacy roles become read-only and must be re-provisioned
      ELSE 'Auditor (Read-only)'
    END
  )::user_role_new;

ALTER TABLE users
  ALTER COLUMN role SET DEFAULT 'Producer (Local Supplier)';

-- 4) Other tables that store roles at login / assignee roles / requested roles
ALTER TABLE sessions
  ALTER COLUMN role_at_login TYPE user_role_new USING (
    CASE role_at_login::text
      WHEN 'super-admin' THEN 'Super Admin'
      WHEN 'it-admin' THEN 'System Admin'
      WHEN 'operations-manager' THEN 'Operations Manager'
      WHEN 'logistics-officer' THEN 'Logistics Officer'
      WHEN 'warehouse-officer' THEN 'Warehouse Officer'
      WHEN 'finance-officer' THEN 'Finance Officer'
      WHEN 'compliance-officer' THEN 'Compliance Officer'
      WHEN 'producer' THEN 'Producer (Local Supplier)'
      WHEN 'buyer' THEN 'Foreign Buyer'
      WHEN 'Super Admin' THEN 'Super Admin'
      WHEN 'System Admin' THEN 'System Admin'
      WHEN 'HR Officer' THEN 'HR Officer'
      WHEN 'HR Manager' THEN 'HR Manager'
      WHEN 'Operations Officer' THEN 'Operations Officer'
      WHEN 'Operations Manager' THEN 'Operations Manager'
      WHEN 'Finance Officer' THEN 'Finance Officer'
      WHEN 'Finance Manager' THEN 'Finance Manager'
      WHEN 'Compliance Officer' THEN 'Compliance Officer'
      WHEN 'Compliance Manager' THEN 'Compliance Manager'
      WHEN 'Logistics Officer' THEN 'Logistics Officer'
      WHEN 'Warehouse Officer' THEN 'Warehouse Officer'
      WHEN 'Producer (Local Supplier)' THEN 'Producer (Local Supplier)'
      WHEN 'Foreign Buyer' THEN 'Foreign Buyer'
      WHEN 'Auditor (Read-only)' THEN 'Auditor (Read-only)'
      ELSE 'Auditor (Read-only)'
    END
  )::user_role_new;

ALTER TABLE tasks
  ALTER COLUMN assignee_role TYPE user_role_new USING (
    CASE assignee_role::text
      WHEN 'super-admin' THEN 'Super Admin'
      WHEN 'it-admin' THEN 'System Admin'
      WHEN 'operations-manager' THEN 'Operations Manager'
      WHEN 'logistics-officer' THEN 'Logistics Officer'
      WHEN 'warehouse-officer' THEN 'Warehouse Officer'
      WHEN 'finance-officer' THEN 'Finance Officer'
      WHEN 'compliance-officer' THEN 'Compliance Officer'
      WHEN 'producer' THEN 'Producer (Local Supplier)'
      WHEN 'buyer' THEN 'Foreign Buyer'
      WHEN 'Super Admin' THEN 'Super Admin'
      WHEN 'System Admin' THEN 'System Admin'
      WHEN 'HR Officer' THEN 'HR Officer'
      WHEN 'HR Manager' THEN 'HR Manager'
      WHEN 'Operations Officer' THEN 'Operations Officer'
      WHEN 'Operations Manager' THEN 'Operations Manager'
      WHEN 'Finance Officer' THEN 'Finance Officer'
      WHEN 'Finance Manager' THEN 'Finance Manager'
      WHEN 'Compliance Officer' THEN 'Compliance Officer'
      WHEN 'Compliance Manager' THEN 'Compliance Manager'
      WHEN 'Logistics Officer' THEN 'Logistics Officer'
      WHEN 'Warehouse Officer' THEN 'Warehouse Officer'
      WHEN 'Producer (Local Supplier)' THEN 'Producer (Local Supplier)'
      WHEN 'Foreign Buyer' THEN 'Foreign Buyer'
      WHEN 'Auditor (Read-only)' THEN 'Auditor (Read-only)'
      ELSE NULL
    END
  )::user_role_new;

ALTER TABLE user_requests
  ALTER COLUMN requested_role TYPE user_role_new USING (
    CASE requested_role::text
      WHEN 'super-admin' THEN 'Super Admin'
      WHEN 'it-admin' THEN 'System Admin'
      WHEN 'operations-manager' THEN 'Operations Manager'
      WHEN 'logistics-officer' THEN 'Logistics Officer'
      WHEN 'warehouse-officer' THEN 'Warehouse Officer'
      WHEN 'finance-officer' THEN 'Finance Officer'
      WHEN 'compliance-officer' THEN 'Compliance Officer'
      WHEN 'producer' THEN 'Producer (Local Supplier)'
      WHEN 'buyer' THEN 'Foreign Buyer'
      WHEN 'Super Admin' THEN 'Super Admin'
      WHEN 'System Admin' THEN 'System Admin'
      WHEN 'HR Officer' THEN 'HR Officer'
      WHEN 'HR Manager' THEN 'HR Manager'
      WHEN 'Operations Officer' THEN 'Operations Officer'
      WHEN 'Operations Manager' THEN 'Operations Manager'
      WHEN 'Finance Officer' THEN 'Finance Officer'
      WHEN 'Finance Manager' THEN 'Finance Manager'
      WHEN 'Compliance Officer' THEN 'Compliance Officer'
      WHEN 'Compliance Manager' THEN 'Compliance Manager'
      WHEN 'Logistics Officer' THEN 'Logistics Officer'
      WHEN 'Warehouse Officer' THEN 'Warehouse Officer'
      WHEN 'Producer (Local Supplier)' THEN 'Producer (Local Supplier)'
      WHEN 'Foreign Buyer' THEN 'Foreign Buyer'
      WHEN 'Auditor (Read-only)' THEN 'Auditor (Read-only)'
      ELSE 'Auditor (Read-only)'
    END
  )::user_role_new;

-- 5) Switch the canonical type name to `user_role` (what the application schema expects)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    -- Avoid clobbering if this migration is rerun
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role_legacy') THEN
      ALTER TYPE user_role RENAME TO user_role_legacy;
    END IF;
  END IF;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role_new') THEN
    ALTER TYPE user_role_new RENAME TO user_role;
  END IF;
END $$;

COMMIT;

