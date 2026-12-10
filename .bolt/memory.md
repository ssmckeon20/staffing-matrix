# Project memory

## Product intent & audience

- Internal scheduling/shift management application ("Shiftline") for teams, shifts, and coverage data
- Also manages people, access, and cost centers; authenticated users; sign-in is landing page
- AI assistant feature answers open-ended questions about schedules
- Each cost center acts as its own fully separate workspace/page

## Brand personality & voice

- Functional, utility-focused internal tool; clear, direct UI labels

## Visual design & UX direction

- **Stack**: Vite + React; Supabase for auth and data; plain class-based CSS in `index.css` (no framework)
- **Auth UI**: `AuthScreen` landing/login; email/password; inline forgot-password form
- **Navigation**: Bottom-left user menu hosts admin tools (People & access, Delete a cost center, Change password); cost center selection/switching in-app
- **Workspace layout**: Tabbed sections (Team tab, Staffing Matrix, Employee Schedule, templates, holidays, notes, Change History)
- **Modals**: Modal + success confirmation pattern (e.g. `ChangePasswordModal`); used for cost center creation
- **Chat UI**: Existing assistant chat interface; drops cached schedule data on cost center switch
- **Components**: Reusable `Button`; feedback via `.success-banner` / `.error-banner`; custom icons by name (e.g. "lock", "check")

## Decisions, constraints & rationale

- **Cost center isolation (implemented)**: All data reads filtered by active cost center; workspace-level writes (teams, schedules, holidays, notes, history) stamped with `site id`; holidays/notes/history have per-cost-center storage with DB policies restricted to member cost centers; old "allow all" holidays policies removed. UI state (editors, filters, selected groups, collapsed rows) resets on switch. New cost centers start empty (first-run style); existing data preserved with original cost center.
- Migration note communicated: pre-existing roster stays under its original cost center only; moving data between cost centers requires re-creation.
- **Supabase auth**: Built-in password flows (`resetPasswordForEmail`, `updateUser`); no custom backend; defaults accepted for email templates/validation
- **AI upgrade**: Gemini 2.5 Flash via server-side Supabase edge function; schedule data compressed into compact summary as context; existing proposal/approval system preserved
- Templates already carried a site id, simplifying scoping

## Open questions & assumptions

- User hasn't yet verified the create-and-switch flow in the live UI (only build + DB policy checks done)
- Whether existing data ever needs retroactive reassignment to other cost centers (told user it requires re-creation)
- Supabase project assumed configured with password reset email templates
- Edge function deployment/configuration details not yet confirmed
- Gemini rate limits, error-handling strategy, token/cost budget not established