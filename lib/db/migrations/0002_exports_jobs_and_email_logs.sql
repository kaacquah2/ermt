-- Add DB-backed exports + email logs
-- - export_schedules: replaces in-memory scheduled exports
-- - export_jobs: tracks export actions (CSV/PDF/etc.)
-- - email_logs: records outbound email attempts/results

BEGIN;

CREATE TABLE IF NOT EXISTS export_schedules (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  report_config jsonb NOT NULL,
  schedule jsonb NOT NULL,
  format text NOT NULL DEFAULT 'csv',
  email text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  last_run timestamp,
  next_run timestamp,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS export_schedules_user_id_idx ON export_schedules(user_id);
CREATE INDEX IF NOT EXISTS export_schedules_is_active_idx ON export_schedules(is_active);

CREATE TABLE IF NOT EXISTS export_jobs (
  id text PRIMARY KEY,
  user_id text REFERENCES users(id) ON DELETE SET NULL,
  type text NOT NULL,
  status text NOT NULL DEFAULT 'created',
  payload jsonb,
  error text,
  created_at timestamp NOT NULL DEFAULT now(),
  completed_at timestamp
);

CREATE INDEX IF NOT EXISTS export_jobs_user_id_idx ON export_jobs(user_id);
CREATE INDEX IF NOT EXISTS export_jobs_type_idx ON export_jobs(type);
CREATE INDEX IF NOT EXISTS export_jobs_status_idx ON export_jobs(status);

CREATE TABLE IF NOT EXISTS email_logs (
  id text PRIMARY KEY,
  user_id text REFERENCES users(id) ON DELETE SET NULL,
  "to" text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  template_id text,
  variables jsonb,
  status text NOT NULL DEFAULT 'pending',
  message_id text,
  error text,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_logs_user_id_idx ON email_logs(user_id);
CREATE INDEX IF NOT EXISTS email_logs_status_idx ON email_logs(status);
CREATE INDEX IF NOT EXISTS email_logs_to_idx ON email_logs("to");

COMMIT;

