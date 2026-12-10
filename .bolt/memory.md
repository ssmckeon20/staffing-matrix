# Project memory

## Product intent & audience

- Internal scheduling/shift management application ("Shiftline") for teams, shifts, and coverage data
- Also manages people, access, and cost centers; authenticated users; sign-in is landing page
- AI assistant feature helps users ask open-ended questions about schedules
- Each cost center is intended to act as its own fully separate workspace/page

## Brand personality & voice

- Functional, utility-focused internal tool; UI text uses clear, direct labels

## Visual design & UX direction

- **Stack**: Vite + React; Supabase for auth and data
- **Auth UI**: `AuthScreen` as landing/login; email/password fields; forgot-password inline form
- **Navigation**: Bottom-left user click-menu hosts admin tools (People & access, Delete a cost center, Change password); cost center selection/switching exists in the app
- **Workspace layout**: Tabbed sections (Team tab, schedules, templates, holidays, notes, history, staffing details)
- **Modals**: Modal + success confirmation pattern (e.g. `ChangePasswordModal`); used for cost center creation flow
- **Chat UI**: Existing chat interface for AI assistant; preserved during AI upgrade
- **Components**: Reusable `Button`; success/error feedback via `.success-banner` / `.error-banner` in `index.css`
- **Icons**: Custom icon set referenced by name (e.g. "lock", "check")
- **Styling**: Plain CSS in `index.css`, class-based (no framework)

## Decisions, constraints & rationale

- **Cost center isolation** (active work): currently creating a cost center reuses the existing team/data view — user requires each cost center to be a fresh, separate Shiftline page with its own team, employees, schedules, templates, holidays, notes, and history; new cost centers must open empty
- Plan: selected cost center must drive the entire workspace; clear/reset data, filters, selected team, and views when switching; new cost center becomes active workspace on creation; data scoped to current cost center; role boundaries respected (admins/owners limited to their cost centers, viewers read-only)
- **Supabase auth**: Built-in methods for password flows (`resetPasswordForEmail`, `updateUser`); no custom backend
- **AI upgrade**: Replacing keyword-matching assistant logic with Gemini 2.5 Flash via server-side edge function; edge function receives schedule data + user question, returns AI response
- **Schedule data packaging**: Team, shifts, and coverage data compressed into compact summary for AI context
- **Proposal/approval system**: Existing system for AI-suggested changes; preserved during upgrade
- Supabase defaults accepted for email templates and password validation

## Open questions & assumptions

- Data model currently may not associate teams/schedules with a cost center — scoping strategy (per-cost-center IDs vs. filtering) not yet confirmed
- Existing data migration: whether pre-existing cost centers need retroactive data separation is unresolved
- Supabase project assumed configured with auth and password reset email templates
- Password validation rules unspecified; relies on Supabase defaults; no client-side strength meter defined
- Edge function deployment details and Supabase function configuration not yet confirmed
- Gemini API rate limits, error-handling strategy, and token/cost budget not established