# Project memory

## Product intent & audience

- Internal scheduling/shift management application ("Shiftline") for teams, shifts, and coverage data
- Also manages people, access, and cost centers; authenticated users; sign-in is landing page
- **Target audience clarified: healthcare workers** — marketing copy and visuals should speak to hospital departments, coordinators, and patient-care contexts
- AI assistant feature answers open-ended questions about schedules
- Each cost center acts as its own fully separate workspace/page

## Brand personality & voice

- Professional, business-grade product feel — user wants the landing page to "invite" people to use it, not just look like a utility
- Marketing copy uses benefit-driven business language (e.g. "less time in spreadsheets, more time on patient care")
- Healthcare-flavored messaging and imagery are appropriate

## Visual design & UX direction

- **Stack**: Vite + React; Supabase for auth and data; plain class-based CSS in `index.css` (no framework)
- **Theme color evolution**: Blue → graphite/grey (rejected — felt greyscale) → **deep emerald/teal palette**, current choice; healthcare-associated; used for buttons, links, highlights, accents. Alternates previously offered: warm gray (also rejected via the greyscale feedback). User open to teal pushed more green or more slate
- **Auth/landing UI**: `AuthScreen` full-page split layout. Left panel: emerald gradient hero with a **real stock photograph** (doctors/nurses talking in a hospital hallway) above a rewritten professional pitch ("Scheduling that keeps your whole department covered") and five feature highlights (team roster, staffing matrix, printable employee schedule, AI assistant, change history). Right: sign-in/sign-up box. Narrow screens stack overview above form, collapsing to compact version
- Photos/imagery on the landing page are welcomed by the user
- **Auth flows**: email/password; inline forgot-password form
- **Navigation**: Bottom-left user menu hosts admin tools (People & access, Delete a cost center, Change password); cost center selection/switching in-app
- **Workspace layout**: Tabbed sections (Team tab, Staffing Matrix, Employee Schedule, templates, holidays, notes, Change History)
- **Modals**: Modal + success confirmation pattern (e.g. `ChangePasswordModal`); used for cost center creation and picker/preview dialogs
- **Chat UI**: Existing assistant chat interface; drops cached schedule data on cost center switch
- **Components**: Reusable `Button`; feedback via `.success-banner` / `.error-banner`; custom icons by name (e.g. "lock", "check"); green check indicates "already defined" states

## Decisions, constraints & rationale

- **Theme constraints**: Blue explicitly excluded earlier; greyscale/graphite also rejected as too flat. Emerald/teal chosen for healthcare association and professionalism. Future accents should stay in this family unless user redirects
- **Cost center isolation (implemented)**: All data reads filtered by active cost center; workspace-level writes stamped with `site id`; holidays/notes/history have per-cost-center storage with DB policies restricted to member cost centers. UI state resets on switch. New cost centers start empty; existing data stays under original cost center — moving data requires re-creation
- **Standard holidays library (implemented)**: Shared generator producing standard US federal holidays for any year, with weekend-to-observed-day shifting. "Apply standard holidays" button in Team tab opens year picker (current + next two years) with date preview; idempotent — already-defined holidays shown with check and skipped. Per-cost-center copies
- **Supabase auth**: Built-in password flows (`resetPasswordForEmail`, `updateUser`); no custom backend
- **AI upgrade**: Gemini 2.5 Flash via server-side Supabase edge function; schedule data compressed into compact summary as context; proposal/approval system preserved
- Templates already carried a site id, simplifying scoping

## Open questions & assumptions

- Whether emerald/teal is the final palette is unconfirmed; user open to tweaks (greener, slater, lighter/white-hero layout)
- Which hero photo to use long-term — user may want a different image
- User hasn't yet verified the new landing page, the create-and-switch flow, or the apply-standard-holidays flow in the live UI
- Whether existing data ever needs retroactive reassignment to other cost centers (re-creation required)
- Supabase project assumed configured with password reset email templates
- Edge function deployment/configuration details not yet confirmed
- Gemini rate limits, error-handling strategy, token/cost budget not established
- Standard holidays list is US-only; other regions' needs unconfirmed