# Project memory

## Product intent & audience

- Internal scheduling/shift management application ("Shiftline") for teams, shifts, and coverage data
- Also manages people, access, and cost centers; authenticated users; sign-in is landing page
- **Audience: healthcare support services staff/departments** (not clinical/patient-care staff) — copy speaks to coordinators keeping operations running
- AI assistant feature answers open-ended questions about schedules
- Each cost center acts as its own fully separate workspace/page
- In-app "Guide & FAQ" tab (bottom of left sidebar; six sections with pill navigation) documents that AI accuracy depends on Team tab data (member Notes, overtime thresholds, expected hours, volume plans) and on using "Refresh data" after edits

## Brand personality & voice

- Professional, business-grade product feel; landing page currently feels "not super professional" to user (tolerated for now)
- Tagline: "Staffing & shift management for support services"; copy addresses support services departments directly
- Onboarding/education copy is valued: user wants features explained in-product

## Visual design & UX direction

- **Stack**: Vite + React; Supabase for auth and data; plain class-based CSS in `index.css`
- **Theme**: deep emerald/teal palette for buttons, links, highlights, accents. Blue and graphite/greyscale both rejected. User open to teal pushed more green or more slate
- **Auth/landing UI**: `AuthScreen` full-page split layout — left: emerald gradient hero with headline, tagline, five feature highlights (no stock photo); right: sign-in/sign-up box; stacks on narrow screens. Email/password with inline forgot-password form
- **Navigation**: Bottom-left user menu hosts admin tools (People & access, Delete a cost center, Change password); cost center selection/switching in-app; Guide & FAQ is last left-sidebar tab
- **Workspace layout**: Tabbed sections (Team, Staffing Matrix, Employee Schedule, templates, holidays, notes, Change History, Guide & FAQ)
- **Modals**: Modal + success confirmation pattern; picker/preview dialogs
- **Guide tab pattern**: highlighted tip box for key callouts, sectioned content with pill navigation
- **Chat UI**: Existing assistant chat interface; drops cached schedule data on cost center switch
- **Components**: Reusable `Button`; feedback via `.success-banner` / `.error-banner`; custom icons by name; green check indicates "already defined" states

## Decisions, constraints & rationale

- **Theme constraints**: Blue and greyscale rejected; emerald/teal chosen for healthcare association. Future accents stay in this family unless user redirects
- **Imagery**: Hero photo removed; avoid re-adding stock photography without asking
- **Cost center isolation (implemented)**: All data reads filtered by active cost center; writes stamped with `site id`; holidays/notes/history per-cost-center with DB policies restricted to member cost centers. UI state resets on switch. New cost centers start empty; moving data requires re-creation
- **Standard holidays library (implemented)**: US federal holiday generator with weekend-to-observed shifting; "Apply standard holidays" in Team tab with year picker (current + next two), preview, idempotent apply; per-cost-center copies
- **Supabase auth**: Built-in password flows; no custom backend
- **AI architecture**: Gemini 2.5 Flash via server-side Supabase edge function; schedule context compressed into compact summary; proposal/approval system preserved; model is stateless per request
- **AI sandboxing (implemented, 2025 session)**: Edge function verifies session and cost-center membership itself and fetches all schedule data server-side; browser sends only question, cost center id, and date range. Membership checked via direct table query with verified user id (RPC not used because service role lacks the user session)
- **Notes now in AI context (implemented)**: Member Notes sent to AI with instructions to honor restrictions and never propose a violating shift; "In Training" status also visible to AI. Open consideration: whether Notes may be sent externally to the AI provider
- **Pay differentials (implemented in code, 2025 session)**: Team tab "Pay Differentials" section below Company Holidays. Three trigger types: **by holiday** (one differential per established company holiday), **by shift** (manual time frame, e.g. 18:00–22:00), **by day** (weekday chips). Amount is flat $/hr or percent of employee rate. **Per-differential on/off toggle** instead of a single sites-table master toggle (sites-table writes are owner-only). Differentials automatically boost rates in Staffing Matrix labor spend; Labor Spend card caption shows differential contribution (e.g. "differentials (+$45)"). Per-shift premium pay (existing matrix feature) takes precedence for one-off cases; the two do not stack. Guide & FAQ updated. RLS mirrors existing site-scoped table patterns
- **PENDING DB MIGRATION**: Differential table migration could not be applied (no schema tool that session); SQL saved in `supabase/pay_differentials_pending.sql`. App tolerates the missing table (section renders empty). Next session: "apply the pending differentials migration". Feature cannot save until applied
- Templates already carried a site id, simplifying scoping

## Open questions & assumptions

- **Differentials**: Apply pending migration (`supabase/pay_differentials_pending.sql`), then live-test: create a holiday differential, schedule someone that day, confirm labor spend projection moves
- Whether differentials should also surface in the Employee Schedule / AI assistant context is undecided
- User should live-test: ask the assistant a question in each of two cost centers to confirm answers reflect only that workspace
- Whether sending member Notes to the external AI provider is acceptable — confirm explicitly
- Landing page polish (white hero, mockup, stat strip) is a likely future request; not fully satisfied
- Whether emerald/teal is final palette is unconfirmed
- Not yet verified in live UI: landing page, create-and-switch flow, apply-standard-holidays, Guide & FAQ content depth
- Whether existing data ever needs retroactive reassignment to other cost centers
- Supabase project assumed configured with password reset email templates
- Gemini rate limits, error-handling strategy, token/cost budget not established
- Standard holidays list is US-only; other regions' needs unconfirmed