-- V3 P1 (D1, E3, C2): learner workplace profile, per-user IELTS goals, and
-- cloud-executor circuit breaker state. Additive only; rollback keeps existing
-- code working by stopping reads from these tables.
CREATE TABLE IF NOT EXISTS `workplace_profile` (
	`user_id` text PRIMARY KEY NOT NULL,
	`role_lens` text,
	`start_level` text,
	`zh_mode` text,
	`playback_rate` real DEFAULT 1 NOT NULL,
	`weekly_minutes` integer,
	`target_date` text,
	`onboarded_at` integer,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `learner_goals` (
	`user_id` text PRIMARY KEY NOT NULL,
	`exam` text DEFAULT 'Academic' NOT NULL,
	`listening` real DEFAULT 8.5 NOT NULL,
	`reading` real DEFAULT 9 NOT NULL,
	`writing` real DEFAULT 8.5 NOT NULL,
	`speaking` real DEFAULT 7.5 NOT NULL,
	`overall` real DEFAULT 8.5 NOT NULL,
	`target_date` text,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `executor_circuit_state` (
	`name` text PRIMARY KEY NOT NULL,
	`consecutive_failures` integer DEFAULT 0 NOT NULL,
	`open_until` integer,
	`last_error` text,
	`updated_at` integer NOT NULL
);
