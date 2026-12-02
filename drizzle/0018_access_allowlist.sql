-- V3 A3: email allowlist for automatic tenant provisioning. Additive only.
-- The email decides whether a tenant may be created or promoted from pending;
-- the identity key remains users.(idp_iss, idp_sub). features_json is recorded
-- but P0 provisioning only grants the `workplace` entitlement.
CREATE TABLE IF NOT EXISTS `access_allowlist` (
	`email_normalized` text PRIMARY KEY NOT NULL,
	`role` text DEFAULT 'learner' NOT NULL,
	`features_json` text DEFAULT '["workplace"]' NOT NULL,
	`note` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer
);
