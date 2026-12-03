-- Pronunciation Correction Phase 1 (multi-tenant):
-- Per-tenant target queue, HVPT ear-training attempts, and drill assessment logs,
-- plus drill-specific daily quota columns on user_usage_daily so drill limits
-- never trigger user_cost_ledger.paused and starve async speaking reviews.
CREATE TABLE IF NOT EXISTS `pronunciation_targets` (
	`user_id` text NOT NULL,
	`expected` text NOT NULL,
	`actual` text NOT NULL,
	`priority_score` real DEFAULT 1 NOT NULL,
	`stage` text DEFAULT 'ear_training' NOT NULL,
	`ear_accuracy` real,
	`drill_pass_count` integer DEFAULT 0 NOT NULL,
	`source` text DEFAULT 'hvpt_baseline' NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `expected`, `actual`)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `pronunciation_targets_user_stage` ON `pronunciation_targets` (`user_id`, `stage`, `priority_score`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `hvpt_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`pair_key` text NOT NULL,
	`stimulus_id` text NOT NULL,
	`chosen` text NOT NULL,
	`correct` integer NOT NULL,
	`latency_ms` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `hvpt_attempts_user_pair` ON `hvpt_attempts` (`user_id`, `pair_key`, `created_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `drill_assessments` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`target_key` text NOT NULL,
	`source_kind` text NOT NULL,
	`item_id` text NOT NULL,
	`engine` text DEFAULT 'self_listen_only' NOT NULL,
	`locale` text DEFAULT 'en-US' NOT NULL,
	`accuracy_score` real,
	`prosody_score` real,
	`phonemes_json` text,
	`audio_ms` integer DEFAULT 0 NOT NULL,
	`cost_micro_cny` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `drill_assessments_user_target` ON `drill_assessments` (`user_id`, `target_key`, `created_at`);
--> statement-breakpoint
ALTER TABLE `user_usage_daily` ADD COLUMN `drill_calls` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `user_usage_daily` ADD COLUMN `drill_audio_ms` integer DEFAULT 0 NOT NULL;
