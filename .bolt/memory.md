# Project memory

## Product intent & audience

- Internal scheduling/shift management application ("Shiftline") for teams, shifts, and coverage data
- Also manages people, access, and cost centers; authenticated users; sign-in is landing page
- **Audience: healthcare support services staff/departments** (not clinical/patient-care staff) — copy speaks to coordinators keeping operations running
- AI assistant feature answers open-ended questions about schedules
- Each cost center acts as its own fully separate workspace/page
- In-app "Guide & FAQ" tab documents that AI accuracy depends on Team tab data and on using "Refresh data" after edits

## Brand personality & voice

- Professional, business-grade product feel; landing page currently feels "not super professional" to user (tolerated for now)
- Tagline: "Staffing & shift management for support services"; copy addresses support services departments directly
- Onboarding/education copy is valued: user wants features explained in-product

## Visual design & UX direction

- **Stack**: Vite + React; Supabase for auth and data; plain class-based CSS in `index.css`
- **Theme**: deep emerald/teal palette; blue and graphite/greyscale both rejected; user open to teal pushed more green or more slate
- **Auth/landing UI**: `AuthScreen` full-page split layout — emerald gradient hero with tagline and feature highlights (no stock photo); right: sign-in/sign-up box; stacks on narrow screens. Email/password with inline forgot-password form
- **Navigation**: Bottom-left user menu hosts admin tools; cost center selection/switching in-app; Guide & FAQ is last left-sidebar tab
- **Workspace layout**: Tabbed sections (Team, Staffing Matrix, Employee Schedule, templates, holidays, notes, Change History, Guide & FAQ)
- **Patterns**: Modal + success confirmation; `.success-banner` / `.error-banner` feedback; reusable `Button`; custom icons by name; green check for "already defined" states; Guide tab uses highlighted tip boxes + pill navigation

## Decisions, constraints & rationale

- Emerald/teal chosen for healthcare association; avoid re-adding stock photography without asking
- **Cost center isolation (implemented)**: All reads filtered by active cost center; writes stamped with `site id`; DB policies restricted to member cost centers; UI state resets on switch; new cost centers start empty
- **Standard holidays library (implemented)**: US federal holiday generator with observed shifting; "Apply standard holidays" with preview, idempotent apply, per-cost-center copies
- **AI architecture**: Gemini 2.5 Flash via server-side Supabase edge function; compact schedule context; model stateless per request. Edge function verifies session and cost-center membership server-side; browser sends only question, cost center id, date range. Member Notes and "In Training" status sent to AI with instructions to never propose violating shifts
- **Pay differentials (implemented in code)**: Trigger types by holiday / by shift / by day; flat $/hr or percent; per-differential toggle (sites-table writes are owner-only); boosts Staffing Matrix labor spend; per-shift premium pay takes precedence (no stacking)
- **PENDING DB MIGRATION**: Differential SQL saved in `supabase/pay_differentials_pending.sql`; feature cannot save until applied
- **Growth roadmap (discussed, not built)**: Agreed sequencing for product evolution — (1) add "Organization" layer above cost centers + a third "employee" role as foundation; (2) employee self-service (own-schedule-only view enforced via RLS, PTO/shift-swap requests routed to managers with approve/decline, approved PTO blocks matrix days) — chosen as **best starting point**; (3) mobile employee app reusing same accounts/DB; (4) SSO (Org-level identity, supported by existing auth provider; sales prerequisite for hospitals); (5) HR system integrations (Workday/UKG/ADP-type connectors; build framework + one connector driven by first customer; interim option: scheduled file-based roster import; terminate = deactivate-and-keep-history, never delete); (6) timekeeping export to payroll/workforce systems last
- Rough sizing estimate given: full vision ~10–20M tokens over many sessions (self-service 1–3M; mobile 3–6M; SSO+org 1–2M; HR sync 3–8M; timekeeping 1–3M)

## Open questions & assumptions

- **Differentials**: Apply pending migration, then live-test holiday differential affecting labor spend
- Whether differentials should surface in Employee Schedule / AI context — undecided
- Roadmap sharpening questions pending user answers: which HR/workforce systems do target customers run (UKG, Workday, ADP)? Mobile app: employees only, or managers approving from phone too?
- Whether sending member Notes to external AI provider is acceptable — confirm explicitly
- Live-test assistant isolation across two cost centers
- Landing page polish is a likely future request; whether emerald/teal is final palette unconfirmed
- Not yet verified in live UI: landing page, create-and-switch flow, apply-standard-holidays, Guide & FAQ depth
- Whether existing data ever needs retroactive reassignment across cost centers
- Supabase project assumed configured with password reset email templates; Gemini rate limits/error-handling/budget not established
- Standard holidays list is US-only; other regions unconfirmed