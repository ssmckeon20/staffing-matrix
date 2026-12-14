/*
# AI assistant: server-side cost-center access check

1. New Functions
- `ai_can_access_site(p_site_id uuid)`: SECURITY DEFINER, STABLE. Returns true when the
  signed-in user (derived from auth.uid(), never from a parameter) has a membership row
  in `site_members` for the given cost center. The ai-assistant edge function calls this
  with the caller's JWT before answering any question, so a user can never get AI
  analysis of a cost center they do not belong to.

2. Security changes
- REVOKE EXECUTE on the new function from PUBLIC and anon; GRANT EXECUTE to authenticated.
  The function is not a public RPC — only signed-in users (via the edge function) use it.
- GRANT SELECT on the schedule tables to service_role: the edge function reads schedule
  data itself (instead of trusting browser-supplied data) using the service role, but
  only AFTER the membership check passes, and always filters by the verified site id.
  Tables covered: assignment_groups, team_members, shift_assignments, company_holidays,
  volume_plans.

3. Important notes
- The edge function still requires a valid JWT (verify_jwt = true), and now additionally
  verifies cost-center membership server-side before doing any work.
- No data is changed by this migration; it only adds a check function and read grants.
*/

CREATE OR REPLACE FUNCTION ai_can_access_site(p_site_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM site_members
    WHERE site_members.site_id = p_site_id
      AND site_members.user_id = auth.uid()
  );
$$;

REVOKE EXECUTE ON FUNCTION ai_can_access_site(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION ai_can_access_site(uuid) TO authenticated;

-- The ai-assistant edge function reads schedule data with the service role after the
-- membership check. service_role bypasses RLS but still needs table grants.
GRANT SELECT ON assignment_groups TO service_role;
GRANT SELECT ON team_members TO service_role;
GRANT SELECT ON shift_assignments TO service_role;
GRANT SELECT ON company_holidays TO service_role;
GRANT SELECT ON volume_plans TO service_role;