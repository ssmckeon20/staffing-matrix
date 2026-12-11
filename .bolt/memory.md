# Project memory

## Product intent & audience

- Internal scheduling/shift management application ("Shiftline") for teams, shifts, and coverage data
- Also manages people, access, and cost centers; authenticated users; sign-in is landing page
- **Audience refined: healthcare support services staff/departments** (not clinical/patient-care staff) — copy should speak to coordinators keeping operations running
- AI assistant feature answers open-ended questions about schedules
- Each cost center acts as its own fully separate workspace/page

## Brand personality & voice

- Professional, business-grade product feel; user wants the landing page to "invite" usage, not feel like a utility — though currently feels "not super professional" to them (tolerated for now)
- Current tagline: "Staffing & shift management for support services"; copy addresses support services departments directly
- User previously welcomed benefit-driven healthcare messaging; imagery direction now shifted (see below)

## Visual design & UX direction

- **Stack**: Vite + React; Supabase for auth and data; plain class-based CSS in `index.css` (no framework)
- **Theme**: deep emerald/teal palette, current choice; used for buttons, links, highlights, accents. Blue and graphite/greyscale both previously rejected. User open to teal pushed more green or more slate
- **Auth/landing UI**: `AuthScreen` full-page split layout. Left panel: emerald gradient hero with headline, tagline, and five feature highlights (team roster, staffing matrix, printable employee schedule, AI assistant, change history). **Stock photo removed at user request** — hero is text/gradient only now. Right: sign-in/sign-up box. Narrow screens stack overview above form
- Professional polish is a soft concern; suggested-but-not-chosen directions: light/white hero with teal as accent, product screenshot mockup, stat strip
- **Auth flows**: email/password; inline forgot-password form
- **Navigation**: Bottom-left user menu hosts admin tools (People & access, Delete a cost center, Change password); cost center selection/switching in-app
- **Workspace layout**: Tabbed sections (Team tab, Staffing Matrix, Employee Schedule, templates, holidays, notes, Change History)
- **Modals**: Modal + success confirmation pattern; used for cost center creation and picker/preview dialogs
- **Chat UI**: Existing assistant chat interface; drops cached schedule data on cost center switch
- **Components**: Reusable `Button`; feedback via `.success-banner` / `.error-banner`; custom icons by name (e.g. "lock", "check"); green check indicates "already defined" states

## Decisions, constraints & rationale

- **Theme constraints**: Blue and greyscale/graphite explicitly rejected. Emerald/teal chosen for healthcare association and professionalism. Future accents should stay in this family unless user redirects
- **Imagery**: Hero photo removed; user prefers no stock photography on landing for now — likely avoid re-adding photos without asking
- **Cost center isolation (implemented)**: All data reads filtered by active cost center; workspace-level writes stamped with `site id`; holidays/notes/history have per-cost-center storage with DB policies restricted to member cost centers. UI state resets on switch. New cost centers start empty; moving existing data requires re-creation
- **Standard holidays library (implemented)**: Shared generator producing standard US federal holidays for any year, with weekend-to-observed-day shifting. "Apply standard holidays" button in Team tab opens year picker (current + next two years) with date preview; idempotent — already-defined holidays shown with check and skipped. Per-cost-center copies
- **Supabase auth**: Built-in password flows (`resetPasswordForEmail`, `updateUser`); no custom backend
- **AI upgrade**: Gemini 2.5 Flash via server-side Supabase edge function; schedule data compressed into compact summary as context; proposal/approval system preserved
- Templates already carried a site id, simplifying scoping

## Open questions & assumptions

- Landing page professionalism: user says it's "fine for now" but not fully satisfied; polish pass (white hero, mockup, stat strip) is a likely future request
- Whether emerald/teal is the final palette is unconfirmed; user open to tweaks (greener, slater, lighter layout)
- User hasn't yet verified the new landing page, the create-and-switch flow, or the apply-standard-holidays flow in the live UI
- Whether existing data ever needs retroactive reassignment to other cost centers (re-creation required)
- Supabase project assumed configured with password reset email templates
- Edge function deployment/configuration details not yet confirmed
- Gemini rate limits, error-handling strategy, token/cost budget not established
- Standard holidays list is US-only; other regions' needs unconfirmed