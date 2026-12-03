-- Pronunciation Correction Phase C (Direct Azure Speech SDK sessions):
-- Tracks server-authorized 15s reservations (`reserved` -> `settled` | `aborted`)
-- with locked `utc_day` and authoritative `reference_text`. Lazy 120s expiry
-- enforced in `settle`/`abort` (no cross-tenant cron required).
CREATE TABLE IF NOT EXISTS `drill_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`utc_day` text NOT NULL,
	`source_kind` text NOT NULL,
	`item_id` text NOT NULL,
	`target_key` text NOT NULL,
	`reference_text` text NOT NULL,
	`reserved_ms` integer NOT NULL,
	`reserved_cost_micro_cny` integer NOT NULL,
	`status` text DEFAULT 'reserved' NOT NULL,
	`azure_request_id` text,
	`created_at` integer NOT NULL,
	`resolved_at` integer
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `drill_sessions_user_status` ON `drill_sessions` (`user_id`, `status`, `created_at`);
