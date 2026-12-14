# Project memory

## Product intent & audience

- Internal scheduling/shift management application ("Shiftline") for teams, shifts, and coverage data
- Also manages people, access, and cost centers; authenticated users; sign-in is landing page
- **Audience: healthcare support services staff/departments** (not clinical/patient-care staff) — copy speaks to coordinators keeping operations running
- AI assistant feature answers open-ended questions about schedules
- Each cost center acts as its own fully separate workspace/page
- In-app "Guide & FAQ" tab — bottom of left sidebar; six sections (Getting started, Team, Staffing matrix, Employee schedule, AI assistant, FAQ & troubleshooting) with pill navigation. Documents that AI accuracy depends on Team tab data (member Notes, overtime thresholds, expected hours, volume plans) and on using "Refresh data" after edits

## Brand personality & voice

- Professional, business-grade product feel; landing page currently feels "not super professional" to user (tolerated for now)
- Tagline: "Staffing & shift management for support services"; copy addresses support services departments directly
- Onboarding/education copy is valued: user wants features explained in-product

## Visual design & UX direction

- **Stack**: Vite + React; Supabase for auth and data; plain class-based CSS in `index.css` (no framework)
- **Theme**: deep emerald/teal palette for buttons, links, highlights, accents. Blue and graphite/greyscale both rejected. User open to teal pushed more green or more slate
- **Auth/landing UI**: `AuthScreen` full-page split layout — left: emerald gradient hero with headline, tagline, five feature highlights (no stock photo); right: sign-in/sign-up box; stacks on narrow screens
- **Auth flows**: email/password; inline forgot-password form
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
- **AI upgrade**: Gemini 2.5 Flash via server-side Supabase edge function; schedule context compressed into compact summary; proposal/approval system preserved. AI context pulls only four things (groups, members, shifts in date range, holidays) — all filtered to active cost center; volume plans inherit scoping; cache cleared on switch; model is stateless per request
- **AI sandboxing (planned)**: User wants the assistant strictly sandboxed to the active cost center. Two identified gaps to close: (1) edge function trusts client-packaged data without verifying user's cost-center membership or a valid session — plan is to require auth on every request and verify membership, or preferably have the function fetch data itself using user credentials; (2) member Notes are omitted from the AI context despite Guide documentation — fix planned. Also restrict who can invoke the edge function. Verified via DB security checkup and cross-cost-center switching tests
- Templates already carried a site id, simplifying scoping

## Open questions & assumptions

- **AI sandboxing decisions pending**: Should the edge function fetch data itself (stronger) vs. verify membership of client-sent data (simpler)? Should Notes be sent to the AI provider (external data exposure — user's conscious yes/no needed)?
- Landing page polish (white hero, mockup, stat strip) is a likely future request; not fully satisfied
- Whether emerald/teal is final palette is unconfirmed
- User hasn't verified in live UI: landing page, create-and-switch flow, apply-standard-holidays, Guide & FAQ content depth
- Whether existing data ever needs retroactive reassignment to other cost centers
- Supabase project assumed configured with password reset email templates
- Edge function deployment/configuration details not yet confirmed
- Gemini rate limits, error-handling strategy, token/cost budget not established
- Standard holidays list is US-only; other regions' needs unconfirmed