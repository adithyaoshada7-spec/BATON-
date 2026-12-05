# BATON — AI Agent Engineering & Quality Rules

> **Core Directive:** Read the relevant codebase files before proposing or applying changes. Never guess business logic, file paths, types, or workflow transitions. If a requirement, UI change, or edge case is ambiguous, **stop and ask before writing code**.

---

## 1. Anti-Assumption Protocol (Mandatory)

Before editing any file, the AI agent **MUST**:

1. **Read Before Writing:**
   * Inspect `src/types/baton.ts`, `src/context/BatonContext.tsx`, and `src/services/batonStore.ts` before adding or modifying fields, statuses, roles, or actions.
   * Never invent property names, route paths, or helper functions without verifying they exist in the codebase.
2. **Verify Database & Demo Parity:**
   * Any change to data models in `src/types/baton.ts` or `src/data/seedData.ts` must be checked against `supabase/migrations/0001_baton_schema.sql` so offline demo mode (`localStorage` + `IndexedDB`) and production mode (`Supabase`) never drift apart.
3. **Never Assume Agency Workflow Changes:**
   * Do not alter the 7-step hand-off sequence, SLA working-hour calculations (`src/lib/sla.ts`), role permissions, or Greenlight billing triggers unless explicitly requested by the user.
4. **Ask Instead of Guessing:**
   * When a user request lacks specifics (e.g., *"make this easier for Account Managers"* or *"fix the pipeline flow"*), list the exact options and ask for confirmation before modifying components.

---

## 2. Domain & Workflow Guardrails (Do Not Break)

1. **The One Rule (*"If it didn't happen in BATON, it didn't happen"*):**
   * Preserve the immutable audit trail (`BATON AUDIT TRAIL`) in `PieceDetailModal.tsx` and `BatonContext.tsx` on every hand-off, approval, rejection, and publish event.
   * Never add shortcuts or overrides that bypass audit trail logging.
2. **Sequential Quality Gates (Step 5):**
   * Maintain strict approval order (`Creative Head → Account Manager → Client`) unless the user explicitly approves a role-override feature.
   * Client approval **must** lock the versioned **Posting pack** (`src/components/PostingPackCard.tsx`) so approved creatives, captions, and hashtags cannot be altered silently before publishing.
3. **Greenlight Automation (Step 3):**
   * Approving a monthly plan in `Content plans` (`src/pages/ContentPlansPage.tsx`) or `/review/:token` (`src/pages/PublicReviewPage.tsx`) must continue to spawn pipeline pieces and trigger invoice generation (`src/pages/InvoicesReceiptsPage.tsx`) accurately.
4. **Dual-Mode Persistence Safety:**
   * The app must run cleanly **without** `VITE_SUPABASE_URL` configured (using `localStorage` + `IndexedDB` in `src/lib/fileStorage.ts` and `src/services/batonStore.ts`) AND **with** Supabase configured (`src/lib/supabase.ts`).
   * Never break offline/demo fallback mode while building Supabase features, or vice versa.
5. **Routing & Netlify Deployment Compatibility:**
   * Preserve SPA redirect rules in `netlify.toml` so direct links like `/review/:token` never return `404` on refresh.
   * Keep serverless email logic in `netlify/functions/send-reminder.mts` compatible with Netlify Functions.

---

## 3. Code Quality & Architecture Standards

1. **Strict TypeScript (`tsconfig.app.json`):**
   * Zero `any` types unless strictly unavoidable and documented.
   * Reuse union types and interfaces from `src/types/baton.ts` rather than duplicating string literals across pages.
2. **Single Source of Truth for Business Logic:**
   * Keep state mutations, SLA checks, and workflow transitions centralized inside `src/context/BatonContext.tsx`, `src/services/batonStore.ts`, and `src/lib/sla.ts`.
   * Keep UI components (`src/pages/*` and `src/components/*`) focused on rendering and user interaction—do not scatter billing or SLA math inside JSX.
3. **Role-Based UI Clarity (`Working as`):**
   * Every new button, modal action, or sidebar item (`src/components/Sidebar.tsx`) must respect the active role (`Admin / CEO`, `Account Manager`, `Planner / Writer`, `Head of Creative`, `Designer`, `Video Editor`, `Publisher`, `Finance`, `Client`).
   * Avoid adding clutter to roles that do not own that action.
4. **File & Media Handling:**
   * Always use `src/lib/fileStorage.ts` (IndexedDB blob persistence) for uploaded creative deliverables (`PNG`, `JPG`, `SVG`, `MP4`, `MOV`, `PDF`) so large video previews do not exceed `localStorage` quota limits.
5. **Printable & Client-Facing Views:**
   * Keep `src/components/ClientPortalLayout.tsx` and `src/components/PrintableDocument.tsx` clean, unbranded of internal agency clutter, and print-safe.

---

## 4. Pre-Completion Verification Checklist

Before finishing any task, the agent **MUST** verify:

- [ ] **Type Check & Production Build:** `npm run build` passes with zero TypeScript or Vite bundling errors.
- [ ] **Role & Workflow Check:** Tested the affected flow under the relevant **Working as** role(s) with zero browser console errors.
- [ ] **Seed Data Compatibility:** Existing demo records in `src/data/seedData.ts` still load without runtime crashes or missing property errors.
- [ ] **Minimal, Focused Diff:** Only files necessary for the requested change were modified; no unrelated formatting churn or deleted features.
- [ ] **Clear Handoff Summary:** Explain *what* changed, *which files* were touched, and *any follow-up SQL (`0001_baton_schema.sql`) or `.env` steps* required.
