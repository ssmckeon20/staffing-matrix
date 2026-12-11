# Project memory

## Product intent & audience

- Internal scheduling/shift management application ("Shiftline") for teams, shifts, and coverage data
- Also manages people, access, and cost centers; authenticated users; sign-in is landing page
- AI assistant feature answers open-ended questions about schedules
- Each cost center acts as its own fully separate workspace/page

## Brand personality & voice

- Functional, utility-focused internal tool; clear, direct UI labels
- Landing page doubles as product overview — user values communicating what the app does, not just a login box

## Visual design & UX direction

- **Stack**: Vite + React; Supabase for auth and data; plain class-based CSS in `index.css` (no framework)
- **Theme color (changed)**: Blue fully removed in favor of a neutral graphite palette (dark gray/zinc tones) for buttons, links, highlights, and the primary group color; matches the dark hero panel. Alternates (warm gray, other neutrals) offered if graphite feels too stark
- **Auth/landing UI**: `AuthScreen` is now a full-page split layout — dark graphite overview panel on the left explaining Shiftline (shift scheduling, one private workspace per cost center) with five feature highlights (team roster, staffing matrix, printable employee schedule, AI assistant, change history); sign-in/sign-up box on the right. On narrow screens the overview stacks above the form and collapses to a compact version
- **Auth flows**: email/password; inline forgot-password form
- **Navigation**: Bottom-left user menu hosts admin tools (People & access, Delete a cost center, Change password); cost center selection/switching in-app
- **Workspace layout**: Tabbed sections (Team tab, Staffing Matrix, Employee Schedule, templates, holidays, notes, Change History)
- **Modals**: Modal + success confirmation pattern (e.g. `ChangePasswordModal`); used for cost center creation and picker/preview dialogs
- **Chat UI**: Existing assistant chat interface; drops cached schedule data on cost center switch
- **Components**: Reusable `Button`; feedback via `.success-banner` / `.error-banner`; custom icons by name (e.g. "lock", "check"); green check indicates "already defined" states

## Decisions, constraints & rationale

- **Cost center isolation (implemented)**: All data reads filtered by active cost center; workspace-level writes (teams, schedules, holidays, notes, history) stamped with `site id`; holidays/notes/history have per-cost-center storage with DB policies restricted to member cost centers; old "allow all" holidays policies removed. UI state resets on switch. New cost centers start empty; existing data preserved with original cost center. Pre-existing roster stays under its original cost center only; moving data requires re-creation.
- **Standard holidays library (implemented)**: Shared generator producing standard US federal holidays for any year, with weekend-to-observed-day shifting (Fri/Mon). "Apply standard holidays" button in Team tab holidays section opens a year picker (current + next two years) with date preview; idempotent — already-defined holidays shown with check and skipped, never duplicated. Each cost center gets its own copy (consistent with isolation). Especially useful for new empty cost centers.
- **Supabase auth**: Built-in password flows (`resetPasswordForEmail`, `updateUser`); no custom backend; defaults accepted for email templates/validation
- **AI upgrade**: Gemini 2.5 Flash via server-side Supabase edge function; schedule data compressed into compact summary as context; existing proposal/approval system preserved
- **No-blue constraint**: User explicitly excluded blue as theme color; any future accent changes must stay neutral
- Templates already carried a site id, simplifying scoping

## Open questions & assumptions

- User hasn't yet verified the new landing page, the create-and-switch flow, or the apply-standard-holidays flow in the live UI
- Whether graphite is the final neutral choice (warm gray offered as alternative) is unconfirmed
- Whether existing data ever needs retroactive reassignment to other cost centers (told user it requires re-creation)
- Supabase project assumed configured with password reset email templates
- Edge function deployment/configuration details not yet confirmed
- Gemini rate limits, error-handling strategy, token/cost budget not established
- Standard holidays list is US-only; whether other regions' holiday sets are needed is unconfirmed