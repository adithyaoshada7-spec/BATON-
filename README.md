# BATON — Faith & Hope

**Client Content Approval & Deployment System** for Faith & Hope (*Imagination + Creativity = Innovation*).

> **The One Rule:** *If it didn't happen in BATON, it didn't happen.*

## Architecture & Tech Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v3
- **Backend / Database / Auth / Storage:** Supabase (Postgres + Auth + Storage + Row-Level Security) with instant local storage + IndexedDB blob persistence when `VITE_SUPABASE_URL` is not configured
- **Hosting & Email Alerts:** Netlify (`netlify.toml` + `netlify/functions/send-reminder.mts`)

## Seven Hand-offs, Every Month
1. **Brief** — Strategy, brand guide, and reference files per client (`Clients`).
2. **Plan** — Strategy → Titles → Captions → Promotion check (`Content plans`, manual planning & captioning).
3. **Greenlight** — Client approves the monthly plan (via Client Portal or shareable `/review/:token` link); pipeline pieces spawn automatically and an invoice is issued immediately.
4. **Produce** — Design, animation, video edit, or shoot with versioned file uploads (`Content pipeline`).
5. **Approve** — Sequential quality gates: Creative Head → Account Manager → Client. Client approval locks the versioned **Posting pack**.
6. **Post & boost** — Publisher downloads approved files and copies caption + hashtags in one click, records the live post URL & timestamp, and logs boost results.
7. **Report & receipt** — Finance records full/partial payments to auto-issue numbered receipts; Account Managers compile and publish month-end Campaign Reports.

## Local Development
```bash
npm install
npm run dev
```

## Connecting Supabase for Production
1. Create a Supabase project and run `supabase/migrations/0001_baton_schema.sql` in the SQL Editor.
2. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Restart `npm run dev` or deploy to Netlify with those environment variables configured.
