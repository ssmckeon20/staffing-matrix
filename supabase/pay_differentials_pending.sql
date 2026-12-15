-- PENDING: apply this SQL with the Supabase migration tool (mcp__supabase__apply_migration)
-- when available. It has NOT been applied yet. App code tolerates the table
-- being absent (differentials list just stays empty).
--
/*
# Pay differentials

1. Plain-English summary
Adds automatic pay differentials per cost center. A differential is a named
pay add-on (for example "Holiday differential" or "Evening diff") that the
Staffing Matrix applies automatically when a scheduled shift falls into its
trigger:

- `holiday`: the shift's date matches one of the cost center's company holidays.
- `shift`: the shift overlaps a manually entered time frame (e.g. 18:00-22:00).
- `day`: the shift falls on one of the selected days of the week.

A differential can add a flat dollar amount to the employee's hourly rate or
a percentage of it. Each differential has its own on/off switch. The per-shift
"Premium Pay" option (the existing one-off tool in the matrix) always takes
precedence over automatic differentials.

2. New Tables
- `pay_differentials`
  - `id` (uuid, primary key)
  - `site_id` (uuid, not null) - the cost center this differential belongs to
  - `name` (text, not null)
  - `trigger_type` (text, not null) - 'holiday' | 'shift' | 'day'
  - `amount_type` (text, not null) - 'base_plus' (flat $/hr) | 'rate_plus_percent' (%)
  - `amount` (numeric, not null)
  - `holiday_date` (date, nullable) - used when trigger_type = 'holiday'
  - `start_time` / `end_time` (time, nullable) - used when trigger_type = 'shift'
  - `days_of_week` (integer array, nullable) - used when trigger_type = 'day' (0=Sunday)
  - `enabled` (boolean, default true)
  - `created_at` / `updated_at` (timestamps)

3. Security
- RLS enabled on `pay_differentials`.
- Four separate policies scoped `TO authenticated` using the existing
  `user_site_ids()` / `user_can_write_site()` helpers, so each cost center's
  differentials are visible only to its members and writable only by editors.
- SELECT/INSERT/UPDATE/DELETE granted to `authenticated`; SELECT granted to
  `service_role` so server-side code (e.g. the AI assistant edge function)
  can read differentials.

4. Important notes
- Matching and math live in the app (frontend); the table only stores definitions.
- No existing data is modified.
*/

CREATE TABLE IF NOT EXISTS pay_differentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  name text NOT NULL,
  trigger_type text NOT NULL DEFAULT 'holiday' CHECK (trigger_type IN ('holiday', 'shift', 'day')),
  amount_type text NOT NULL DEFAULT 'base_plus' CHECK (amount_type IN ('base_plus', 'rate_plus_percent')),
  amount numeric NOT NULL DEFAULT 0,
  holiday_date date,
  start_time time,
  end_time time,
  days_of_week integer[],
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pay_differentials_site_idx ON pay_differentials(site_id);

ALTER TABLE pay_differentials ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON pay_differentials TO authenticated;
GRANT SELECT ON pay_differentials TO service_role;

DROP POLICY IF EXISTS "pd_select" ON pay_differentials;
CREATE POLICY "pd_select" ON pay_differentials FOR SELECT
TO authenticated
USING (site_id IN (SELECT public.user_site_ids()));

DROP POLICY IF EXISTS "pd_insert" ON pay_differentials;
CREATE POLICY "pd_insert" ON pay_differentials FOR INSERT
TO authenticated
WITH CHECK (public.user_can_write_site(site_id));

DROP POLICY IF EXISTS "pd_update" ON pay_differentials;
CREATE POLICY "pd_update" ON pay_differentials FOR UPDATE
TO authenticated
USING (public.user_can_write_site(site_id))
WITH CHECK (public.user_can_write_site(site_id));

DROP POLICY IF EXISTS "pd_delete" ON pay_differentials;
CREATE POLICY "pd_delete" ON pay_differentials FOR DELETE
TO authenticated
USING (public.user_can_write_site(site_id));
