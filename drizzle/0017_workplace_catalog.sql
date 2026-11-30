-- V2 workplace track (second functional track alongside IELTS prep).
-- Per-user published scenario catalog + rehearsal assignments, mirroring
-- teacher_lessons so every row carries user_id and the tenant tripwire applies.
-- Content is content-addressed (sha256); frozen review snapshots reference the
-- SHA, so a published scenario is immutable. All changes are additive.
CREATE TABLE IF NOT EXISTS `workplace_scenarios` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`version` text NOT NULL,
	`sha256` text NOT NULL,
	`surface` text NOT NULL,
	`role_lens` text NOT NULL,
	`payload_json` text NOT NULL,
	`provenance` text DEFAULT 'original' NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`, `version`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `workplace_scenarios_sha` ON `workplace_scenarios` (`user_id`,`sha256`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `workplace_scenarios_surface` ON `workplace_scenarios` (`user_id`,`surface`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `workplace_assignments` (
	`user_id` text NOT NULL,
	`scenario_id` text NOT NULL,
	`scenario_version` text NOT NULL,
	`week_key` text NOT NULL,
	`state` text DEFAULT 'assigned' NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `scenario_id`, `week_key`)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `workplace_assignments_week` ON `workplace_assignments` (`user_id`,`week_key`);
--> statement-breakpoint
ALTER TABLE `review_tasks` ADD `context_kind` text DEFAULT 'ielts' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `review_tasks_context_due` ON `review_tasks` (`context_kind`,`state`,`next_at`,`id`);
