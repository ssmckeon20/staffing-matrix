# Project memory

## Product intent & audience

- Internal scheduling/shift management application ("Shiftline") for teams, shifts, and coverage data
- Also manages people, access, and cost centers; authenticated users; sign-in is landing page
- **Audience: healthcare support services staff/departments** (not clinical/patient-care staff) — copy speaks to coordinators keeping operations running
- AI assistant feature answers open-ended questions about schedules
- Each cost center acts as its own fully separate workspace/page
- **New: in-app "Guide & FAQ" tab** — bottom of left sidebar; six sections (Getting started, Team, Staffing matrix, Employee schedule, AI assistant, FAQ & troubleshooting) with pill navigation. Explicitly documents that AI accuracy depends on Team tab data (member Notes like "can't work Tuesdays", overtime thresholds, expected hours, volume plans) and on using "Refresh data" after edits

## Brand personality & voice

- Professional, business-grade product feel; user wants the landing page to "invite" usage, though currently feels "not super professional" to them (tolerated for now)
- Tagline: "Staffing & shift management for support services"; copy addresses support services departments directly
- Onboarding/education copy is valued: user wants features (volume plan, templates, AI context) explained in-product, not just in docs

## Visual design & UX direction

- **Stack**: Vite + React; Supabase for auth and data; plain class-based CSS in `index.css` (no framework)
- **Theme**: deep emerald/teal palette for buttons, links, highlights, accents. Blue and graphite/greyscale both rejected. User open to teal pushed more green or more slate
- **Auth/landing UI**: `AuthScreen` full-page split layout — left: emerald gradient hero with headline, tagline, five feature highlights (no stock photo, removed at user request); right: sign-in/sign-up box. Narrow screens stack overview above form
- **Auth flows**: email/password; inline forgot-password form
- **Navigation**: Bottom-left user menu hosts admin tools (People & access, Delete a cost center, Change password); cost center selection/switching in-app; Guide & FAQ is a left-sidebar tab placed last
- **Workspace layout**: Tabbed sections (Team, Staffing Matrix, Employee Schedule, templates, holidays, notes, Change History, Guide & FAQ)
- **Modals**: Modal + success confirmation pattern; picker/preview dialogs
- **Guide tab pattern**: highlighted tip box for key callouts (AI context), sectioned browsable content with pill navigation
- **Chat UI**: Existing assistant chat interface; drops cached schedule data on cost center switch
- **Components**: Reusable `Button`; feedback via `.success-banner` / `.error-banner`; custom icons by name (e.g. "lock", "check"); green check indicates "already defined" states

## Decisions, constraints & rationale

- **Theme constraints**: Blue and greyscale rejected; emerald/teal chosen for healthcare association and professionalism. Future accents should stay in this family unless user redirects
- **Imagery**: Hero photo removed; avoid re-adding stock photography without asking
- **Cost center isolation (implemented)**: All data reads filtered by active cost center; workspace writes stamped with `site id`; holidays/notes/history per-cost-center with DB policies restricted to member cost centers. UI state resets on switch. New cost centers start empty; moving data requires re-creation
- **Standard holidays library (implemented)**: Generator for US federal holidays for any year with weekend-to-observed shifting; "Apply standard holidays" in Team tab opens year picker (current + next two) with preview; idempotent (already-defined skipped with check); per-cost-center copies
- **Supabase auth**: Built-in password flows (`resetPasswordForEmail`, `updateUser`); no custom backend
- **AI upgrade**: Gemini 2.5 Flash via server-side Supabase edge function; schedule data compressed into compact summary as context; proposal/approval system preserved. Assistant accuracy tied to Team tab notes/thresholds — this dependency is now documented in the Guide tab
- Templates already carried a site id, simplifying scoping

## Open questions & assumptions

- Landing page professionalism: "fine for now" but not fully satisfied; polish pass (white hero, mockup, stat strip) is a likely future request
- Whether emerald/teal is final palette is unconfirmed; user open to tweaks
- User hasn't verified in live UI: landing page, create-and-switch flow, apply-standard-holidays, or the new Guide & FAQ content (depth/wording may need department-specific adjustments)
- Whether existing data ever needs retroactive reassignment to other cost centers (re-creation required)
- Supabase project assumed configured with password reset email templates
- Edge function deployment/configuration details not yet confirmed
- Gemini rate limits, error-handling strategy, token/cost budget not established
- Standard holidays list is US-only; other regions' needs unconfirmed