-- V3 B1: global read-only workplace scenario catalog. Additive only; the
-- per-user `workplace_scenarios` table is unchanged. No user_id: this table is
-- shared configuration, not tenant data, so it never enters TENANT_TABLES or
-- the DSR export/deletion.
CREATE TABLE IF NOT EXISTS `workplace_scenarios_global` (
	`id` text NOT NULL,
	`version` text NOT NULL,
	`sha256` text NOT NULL,
	`surface` text NOT NULL,
	`role_lens` text NOT NULL,
	`level` text,
	`payload_json` text NOT NULL,
	`provenance` text DEFAULT 'original' NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`id`, `version`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `wsg_sha` ON `workplace_scenarios_global` (`sha256`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `wsg_surface` ON `workplace_scenarios_global` (`surface`, `role_lens`);
