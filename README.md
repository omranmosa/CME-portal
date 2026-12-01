# CME Prep portal

Bilingual (Arabic/English) exam prep for the Saudi CMA CME-1A and CME-1B exams: study by chapter, practice with instant explanations, timed mocks in the real blueprint, answer review, chapter mastery, readiness score, adaptive practice and spaced review.

## Stack
Next.js 15 (App Router) on Vercel · Supabase (Postgres, Auth, row-level security) · Tailwind CSS 4.

## Setup
1. Copy `.env.example` to `.env.local` and fill in the Supabase URL and publishable key.
2. `npm install && npm run dev`

## Content
`data/bank/*.json` holds the question bank, one file per exam chapter. Each record has `id, exam, chapter, topic, difficulty (1-3), answer (A-D), en{stem,options,explanation}, ar{...}, status, origin`.

## Payments
`src/lib/payments` defines a `PaymentProvider` interface. Moyasar is implemented and switched on with `PAYMENT_PROVIDER=moyasar`, `MOYASAR_SECRET_KEY`, `MOYASAR_WEBHOOK_SECRET` and `SUPABASE_SERVICE_ROLE_KEY`. Until then, admins hand out access codes from `/admin`.

## Database
Tables: exams, chapters, questions, plans, profiles, entitlements, payments, attempts, answers, review_queue, bookmarks, flags, access_codes. Key functions: `record_answer`, `submit_mock`, `finish_attempt`, `chapter_stats`, `redeem_code`, `create_payment`, `mark_payment_paid` (service role only).
