declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    ANALYSIS_SIGNING_KEY?: string;
    ANALYSIS_BUNDLE_VERSION?: string;
    ANALYSIS_RUNTIME_BUNDLE_SHA256?: string;
    ANALYSIS_RELEASED_VERSIONS?: string;
    // Grounded-prosody queue completion contract (iteration-31 rev3). Distinct
    // namespace from the QA acoustic-track ANALYSIS_* gate: releasing a grounded
    // version attests the CONTRACT/integrity gate, not a pronunciation-quality gate.
    GROUNDED_ANALYSIS_VERSION?: string;
    GROUNDED_RELEASED_VERSIONS?: string;
    BANDROOM_PUBLIC_ORIGIN?: string;
    // Backup manifest / recording-ticket HMAC key (app/api/backup/handler.ts).
    // Must match the key that signed any backup being restored (design D-11).
    BANDROOM_BACKUP_KEY?: string;
    // Self-hosted identity mapping (design rev2 §4.2). The owner userId is the
    // original ChatGPT user id, preserved so backup owner checks and all ten
    // tables remain valid without remapping.
    BANDROOM_OWNER_USER_ID?: string;
    BANDROOM_OWNER_EMAIL?: string;
    // CF Access JWT validation, pinned per environment (QA/prod distinct AUD).
    CF_ACCESS_TEAM_DOMAIN?: string;
    CF_ACCESS_APP_AUD?: string;
    // Service-token identity: common_name carries the Client ID, not the token
    // display name (Cloudflare Application token contract).
    BANDROOM_RUNNER_CLIENT_ID?: string;
    BANDROOM_COACH_CLIENT_ID?: string;
    // Read-only mirror mode for the dual-run comparison window (design §4.6):
    // when "1", all write routes reject service and owner writes alike.
    BANDROOM_READONLY?: string;
    // Task lease HMAC key (design rev3.1 §4.3, B1 fix). 32-byte hex.
    // When absent, the lease system is disabled and the legacy taskId+fence
    // path is used (single-owner backward compat).
    BANDROOM_LEASE_KEY?: string;
    BANDROOM_LEASE_KID?: string;
    // One-time migration export endpoint gate (design D-11 branch B). Disabled
    // unless explicitly set to "1"; owner-scope only; removed after cutover.
    BANDROOM_MIGRATION_ENABLED?: string;
    // V3 P0/P1 rollout flags and bindings.
    BANDROOM_AUTH_REASON?: string;
    BANDROOM_ALLOWLIST_PROVISION?: string;
    BANDROOM_GLOBAL_CATALOG?: string;
    BANDROOM_LOG_PEPPER?: string;
    BANDROOM_EXECUTOR?: string;
    BANDROOM_CLOUD_TEXT_MODEL?: string;
    BANDROOM_WORKPLACE_IA?: string;
    DASHSCOPE_API_KEY?: string;
    AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> };
    REVIEW_QUEUE?: { send(message: unknown, options?: { delaySeconds?: number }): Promise<void> };
  }
}
