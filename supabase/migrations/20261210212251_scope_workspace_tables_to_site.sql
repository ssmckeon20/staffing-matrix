/*
# Give each cost center its own workspace data

1. Plain-English summary
  - Each cost center (site) should behave like its own separate Shiftline
    workspace: its own team, schedules, holidays, notes, and history.
  - Three tables were still "workspace-wide" rather than attached to a cost
    center: company_holidays (one global holiday list), schedule_notes (one
    global note) and change_history (one global audit trail). This migration
    finishes their move to per-cost-center storage.
  - Existing rows are NOT deleted or lost: they are attached to the original
    (oldest) cost center, which is the workspace they have always belonged to.

2. Modified Tables
  - `company_holidays`
    - Adds `site_id uuid` referencing `sites(id)` (cascade delete), following
      the same pattern as every other scheduling table.
    - Replaces the global "one holiday per calendar day" uniqueness with
      "one holiday per calendar day per cost center", so two cost centers can
      each define their own Christmas Day, etc. No rows are removed.
  - `schedule_notes`, `change_history`
    - No column changes (both already have `site_id`); only data backfill.

3. Data backfill
  - Every holiday, schedule note, and history row with no cost center is
    attached to the oldest existing cost center (the original workspace).

4. Security (RLS)
  - `company_holidays` policies are rewritten to match the site-isolated model
    used by all other tables since Phase 3:
    - SELECT: caller is a member of the row's cost center.
    - INSERT / UPDATE / DELETE: caller is an Owner or Admin of the row's cost
      center. The existing insert-stamping trigger fills site_id automatically
      where it can.
  - The old anonymous ("no sign-in") policies on company_holidays are removed;
    the app requires sign-in.

5. Important Notes
  - Idempotent: guarded column add, IF EXISTS drops, IF NOT EXISTS creates.
  - No data is dropped or deleted; only the uniqueness rule is relaxed to be
    per-cost-center.
  - The frontend now filters reads and stamps writes with the active cost
    center id, so each workspace loads only its own rows.
*/

-- ============ 1. COMPANY_HOLIDAYS: ADD SITE_ID ============
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute a
    JOIN pg_class c ON a.attrelid = c.oid
    WHERE c.relname = 'company_holidays'
      AND c.relkind = 'r'
      AND a.attname = 'site_id'
      AND NOT a.attisdropped
  ) THEN
    ALTER TABLE public.company_holidays
      ADD COLUMN site_id uuid REFERENCES public.sites(id) ON DELETE CASCADE;
  END IF;
END $$;

-- One holiday per day PER COST CENTER (was: one per day globally).
ALTER TABLE public.company_holidays
  DROP CONSTRAINT IF EXISTS company_holidays_holiday_date_key;

CREATE INDEX IF NOT EXISTS idx_coh_date ON public.company_holidays(holiday_date);
CREATE INDEX IF NOT EXISTS idx_coh_site_id ON public.company_holidays(site_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_coh_site_date
  ON public.company_holidays(site_id, holiday_date);

-- ============ 2. BACKFILL EXISTING ROWS TO THE ORIGINAL WORKSPACE ============
DO $$
DECLARE
  original_site uuid;
BEGIN
  SELECT s.id INTO original_site FROM public.sites s ORDER BY s.created_at LIMIT 1;
  IF original_site IS NOT NULL THEN
    UPDATE public.company_holidays SET site_id = original_site WHERE site_id IS NULL;
    UPDATE public.schedule_notes  SET site_id = original_site WHERE site_id IS NULL;
    UPDATE public.change_history  SET site_id = original_site WHERE site_id IS NULL;
  END IF;
END $$;

-- ============ 3. COMPANY_HOLIDAYS: SITE-ISOLATED POLICIES ============
DROP POLICY IF EXISTS "ch_select" ON public.company_holidays;
DROP POLICY IF EXISTS "ch_insert" ON public.company_holidays;
DROP POLICY IF EXISTS "ch_update" ON public.company_holidays;
DROP POLICY IF EXISTS "ch_delete" ON public.company_holidays;
DROP POLICY IF EXISTS "coh_select_scoped" ON public.company_holidays;
DROP POLICY IF EXISTS "coh_insert_scoped" ON public.company_holidays;
DROP POLICY IF EXISTS "coh_update_scoped" ON public.company_holidays;
DROP POLICY IF EXISTS "coh_delete_scoped" ON public.company_holidays;

CREATE POLICY "coh_select_scoped" ON public.company_holidays FOR SELECT
TO authenticated
USING (site_id IN (SELECT public.user_site_ids()));

CREATE POLICY "coh_insert_scoped" ON public.company_holidays FOR INSERT
TO authenticated
WITH CHECK (public.user_can_write_site(site_id));

CREATE POLICY "coh_update_scoped" ON public.company_holidays FOR UPDATE
TO authenticated
USING (public.user_can_write_site(site_id))
WITH CHECK (public.user_can_write_site(site_id));

CREATE POLICY "coh_delete_scoped" ON public.company_holidays FOR DELETE
TO authenticated
USING (public.user_can_write_site(site_id));
