-- Pronunciation Correction Phase 2 Async Settlement (Plan A):
-- Adds `settled_at` (epoch ms) to `drill_assessments` so D1 `batch()` can
-- atomically insert the assessment and conditionally settle `user_usage_daily`
-- and `user_cost_ledger` exactly once (idempotent under waitUntil + REVIEW_QUEUE retries).
ALTER TABLE `drill_assessments` ADD COLUMN `settled_at` integer;
