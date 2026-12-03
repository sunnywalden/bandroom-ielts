import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const learnerStates = sqliteTable("learner_states", {
  userId: text("user_id").primaryKey(),
  revision: integer("revision").notNull(),
  state: text("state", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
});

export const teacherLessons = sqliteTable("teacher_lessons", {
  userId: text("user_id").notNull(),
  day: integer("day").notNull(),
  lesson: text("lesson", { mode: "json" }).$type<import("@/app/curriculum").Lesson>().notNull(),
}, table => [primaryKey({ columns: [table.userId, table.day] })]);

export const teacherFeedback = sqliteTable("teacher_feedback", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  day: integer("day").notNull(),
  stage: text("stage").notNull(),
  attempt: text("attempt").notNull(),
  evidence: text("evidence").notNull(),
  feedback: text("feedback").notNull(),
  pronunciation:text("pronunciation",{mode:"json"}).$type<{
    band:number;recordingId:string;reviewedWholeClip:true;observation:string;scope:"partial"
  }>(),
  // Automatic review task receipt binding. Null for historic/manual reviews.
  reviewTaskId: text("review_task_id"),
  analysisJson: text("analysis_json", { mode: "json" }).$type<Record<string, unknown>>(),
  // S3.1 (MT-2): author provenance. 'learner-note' | 'coach' | 'coach-runner'.
  // Learner self-notes cannot carry pronunciation/analysis/candidates.
  authorScope: text("author_scope").notNull().default("coach"),
  createdAt: text("created_at").notNull(),
}, table => [
  index("teacher_feedback_user_day").on(table.userId, table.day),
  uniqueIndex("teacher_feedback_review_task").on(table.reviewTaskId),
]);

export const reviewJobs = sqliteTable("review_jobs", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  day: integer("day").notNull(),
  submissionKey: text("submission_key").notNull(),
  requestHash: text("request_hash").notNull(),
  revision: integer("revision").notNull(),
  snapshot: text("snapshot", {mode:"json"}).$type<import("@/lib/review-jobs").FrozenReview>().notNull(),
  createdAt: text("created_at").notNull(),
}, table => [
  uniqueIndex("review_jobs_submission").on(table.userId, table.submissionKey),
  index("review_jobs_user_day").on(table.userId, table.day),
]);

// Mutable processing state. `review_jobs` remains the immutable submission snapshot.
export const reviewTasks = sqliteTable("review_tasks", {
  id: text("id").primaryKey(),
  reviewJobId: text("review_job_id").notNull(),
  userId: text("user_id").notNull(),
  kind: text("kind").notNull(), // 'text' | 'speaking'
  // V2: functional track. 'ielts' (default, legacy) | 'workplace'. The review
  // pipeline is track-agnostic; this column lets the runner pick the rubric
  // without parsing the frozen snapshot. Additive, backward compatible.
  contextKind: text("context_kind").notNull().default("ielts"),
  attemptId: text("attempt_id").notNull(),
  day: integer("day").notNull(),
  attemptRevision: integer("attempt_revision").notNull(),
  recordingId: text("recording_id"),
  stage: text("stage").notNull().default("read_input"),
  state: text("state").notNull().default("queued"),
  fence: integer("fence").notNull().default(0),
  attempts: integer("attempts").notNull().default(0),
  claimKind: text("claim_kind").notNull().default("auto"),
  manualGrantSha256: text("manual_grant_sha256"),
  notificationEpoch: integer("notification_epoch").notNull().default(0),
  retryEpoch: integer("retry_epoch").notNull().default(0),
  claimedClientRunId: text("claimed_client_run_id"),
  leaseUntil: integer("lease_until"),
  nextAt: integer("next_at").notNull(),
  analysisVersion: text("analysis_version"),
  checkpointSha256: text("checkpoint_sha256"),
  coverage: real("coverage"),
  lastError: text("last_error"),
  receiptId: text("receipt_id"),
  claimedBy: text("claimed_by"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  uniqueIndex("review_tasks_job").on(table.reviewJobId),
  uniqueIndex("review_tasks_attempt").on(table.userId, table.attemptId),
  index("review_tasks_due").on(table.userId, table.state, table.nextAt, table.id),
  // Cross-tenant runner claim (rev2 §7): the claim-any query cannot use the
  // per-user due index, so it gets its own (state, next_at, id) index.
  index("review_tasks_claim_any").on(table.state, table.nextAt, table.id),
  // V2: track-filtered due scan (runner picks workplace vs ielts rubric).
  index("review_tasks_context_due").on(table.contextKind, table.state, table.nextAt, table.id),
]);

export const analysisArtifacts = sqliteTable("analysis_artifacts", {
  taskId: text("task_id").notNull(),
  stage: text("stage").notNull(),
  chunkIndex: integer("chunk_index").notNull(),
  analyzerVersion: text("analyzer_version").notNull(),
  inputSha256: text("input_sha256").notNull(),
  artifactSha256: text("artifact_sha256").notNull(),
  bytes: integer("bytes").notNull(),
  objectRef: text("object_ref"),
  payloadJson: text("payload_json", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  createdAt: integer("created_at").notNull(),
}, table => [primaryKey({ columns: [table.taskId, table.stage, table.chunkIndex, table.analyzerVersion] })]);

export const reviewReceipts = sqliteTable("review_receipts", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull(),
  userId: text("user_id").notNull(),
  attemptId: text("attempt_id").notNull(),
  attemptRevision: integer("attempt_revision").notNull(),
  recordingSha256: text("recording_sha256"),
  analysisVersion: text("analysis_version"),
  fence: integer("fence").notNull(),
  feedbackId: text("feedback_id").notNull(),
  outputSha256: text("output_sha256").notNull(),
  outputSha256V2: text("output_sha256_v2"),
  payloadJson: text("payload_json", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  createdAt: integer("created_at").notNull(),
}, table => [
  uniqueIndex("review_receipts_task").on(table.taskId),
  uniqueIndex("review_receipts_attempt").on(table.userId, table.attemptId, table.attemptRevision),
]);

export const schedulerHeartbeats = sqliteTable("scheduler_heartbeats", {
  automationId: text("automation_id").primaryKey(),
  ownerUserId: text("owner_user_id"),
  generation: integer("generation").notNull().default(0),
  clientRunId: text("client_run_id"),
  startedAt: integer("started_at"),
  finishedAt: integer("finished_at"),
  lastSuccessAt: integer("last_success_at"),
  nextExpectedAt: integer("next_expected_at"),
  status: text("status").notNull(),
  detail: text("detail"),
});

// Per-owner heartbeat state. Kept separate from the legacy singleton table so
// v13 can still write scheduler_heartbeats during a rollback.
export const automationHeartbeats = sqliteTable("automation_heartbeats", {
  userId: text("user_id").notNull(),
  automationId: text("automation_id").notNull(),
  generation: integer("generation").notNull().default(0),
  clientRunId: text("client_run_id"),
  startedAt: integer("started_at"),
  finishedAt: integer("finished_at"),
  lastSuccessAt: integer("last_success_at"),
  nextExpectedAt: integer("next_expected_at"),
  status: text("status").notNull(),
  detail: text("detail"),
}, table => [primaryKey({ columns: [table.userId, table.automationId] })]);

// Append-only audit trail. Never store audio, answer text or tokens here.
export const analysisEvents = sqliteTable("analysis_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  at: integer("at").notNull(),
  taskId: text("task_id"),
  // Tenant attribution (rev2 S10). Nullable for legacy/non-task events; new
  // task-bound events are attributed server-side from review_tasks.user_id.
  userId: text("user_id"),
  fence: integer("fence"),
  event: text("event").notNull(),
  stage: text("stage"),
  outcome: text("outcome").notNull(),
  clientRunId: text("client_run_id"),
  requestId: text("request_id"),
  metadataJson: text("metadata_json", { mode: "json" }).$type<Record<string, unknown>>(),
}, table => [index("analysis_events_task").on(table.taskId, table.at)]);

// Personal pronunciation calibration (design rev2 §8, FIX-15/17/22).
// The three tables are additive: existing tables and their data stay unchanged.
// userId is taken from the authenticated session on write; it is never supplied
// by an MCP client. state is CANDIDATE | TRUSTED | SUPPRESSED. TRUSTED promotion
// is disabled until the V3 gate passes (rev2 §4.2), so this data layer only
// derives CANDIDATE/SUPPRESSED.
export const personalCalibration = sqliteTable("personal_calibration", {
  userId: text("user_id").notNull(),
  expected: text("expected").notNull(),
  actual: text("actual").notNull(),
  nConfirmed: integer("n_confirmed").notNull().default(0),
  nRejected: integer("n_rejected").notNull().default(0),
  nUnsure: integer("n_unsure").notNull().default(0),
  nShown: integer("n_shown").notNull().default(0),
  state: text("state").notNull().default("CANDIDATE"),
  ruleVersion: text("rule_version").notNull(),
  detectorVersion: text("detector_version").notNull(),
  inventoryVersion: text("inventory_version").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  primaryKey({ columns: [table.userId, table.expected, table.actual] }),
  index("personal_calibration_user_state").on(table.userId, table.state),
]);

// Server-issued display record. A verdict can only reference a candidate row
// that this server created for this user, which prevents clients from inventing
// (word, expected, actual, atMs) tuples. Catch trials are canonical correct
// items and are represented by expected === actual; isCatchTrial is derived
// server-side from the stored candidate rather than trusted from the client.
export const calibrationCandidates = sqliteTable("calibration_candidates", {
  candidateId: text("candidate_id").primaryKey(),
  userId: text("user_id").notNull(),
  attemptId: text("attempt_id").notNull(),
  recordingId: text("recording_id").notNull(),
  word: text("word").notNull(),
  expected: text("expected").notNull(),
  actual: text("actual").notNull(),
  atMs: integer("at_ms").notNull(),
  detectorConfidence: real("detector_confidence").notNull(),
  shownAt: integer("shown_at").notNull(),
  answeredAt: integer("answered_at"),
}, table => [
  index("calibration_candidates_user_attempt").on(table.userId, table.attemptId),
]);

// Multi-tenant identity registry (rev2 §2.1). Authoritative identity is the
// IdP (iss, sub) pair; email is a mutable verified attribute. Deleted tenants
// keep a permanent `revoked` tombstone so a re-login cannot mint a new tenant.
// userId is an opaque UUID; it is the tenant key used by every learner table.
export const users = sqliteTable("users", {
  userId: text("user_id").primaryKey(),
  idpIss: text("idp_iss").notNull(),
  idpSub: text("idp_sub").notNull(),
  // Nullable: revocation tombstones clear direct PII (MT-2 S9.3). The IdP
  // (iss, sub) pair remains the permanent identity key.
  emailNormalized: text("email_normalized"),
  displayName: text("display_name"),
  role: text("role").notNull().default("learner"), // 'learner' | 'admin'
  status: text("status").notNull().default("pending"), // pending|active|suspended|revoked
  consentVersion: text("consent_version"),
  consentAt: integer("consent_at"),
  revokedAt: integer("revoked_at"),
  revocationEpoch: integer("revocation_epoch").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  uniqueIndex("users_idp_sub").on(table.idpIss, table.idpSub),
  uniqueIndex("users_email").on(table.emailNormalized),
  index("users_status").on(table.status),
]);

// Per-tenant cost ledger (rev2 §2.4). Integer micro-CNY avoids float drift.
// Rows are pre-created on first reservation; `paused` is per tenant, never global.
export const userCostLedger = sqliteTable("user_cost_ledger", {
  userId: text("user_id").notNull(),
  utcDay: text("utc_day").notNull(),
  spentMicroCny: integer("spent_micro_cny").notNull().default(0),
  paused: integer("paused", { mode: "boolean" }).notNull().default(false),
  updatedAt: integer("updated_at").notNull(),
}, table => [primaryKey({ columns: [table.userId, table.utcDay] })]);

// Append-only verdict log. expected/actual are denormalised from the immutable
// candidate so the (user_id, expected, actual) index can serve profile
// recomputation without a join. The unique key is the idempotency contract:
// a retried/double-clicked/replayed verdict cannot double-count.
export const calibrationEvents = sqliteTable("calibration_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  attemptId: text("attempt_id").notNull(),
  candidateId: text("candidate_id").notNull(),
  expected: text("expected").notNull(),
  actual: text("actual").notNull(),
  verdict: text("verdict").notNull(),
  isCatchTrial: integer("is_catch_trial", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at").notNull(),
}, table => [
  uniqueIndex("calibration_events_candidate").on(table.userId, table.attemptId, table.candidateId),
  index("calibration_events_profile").on(table.userId, table.expected, table.actual),
]);

// MT-2 (design rev3.1 §4.6): append-only admin action log. Never stores learner
// content. break-glass reads are logged synchronously before content returns.
export const adminAudit = sqliteTable("admin_audit", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  at: integer("at").notNull(),
  actorUserId: text("actor_user_id").notNull(),
  action: text("action").notNull(),
  targetUserId: text("target_user_id"),
  reason: text("reason"),
  expiresAt: integer("expires_at"),
  metadataJson: text("metadata_json", { mode: "json" }).$type<Record<string, unknown>>(),
}, table => [
  index("admin_audit_actor").on(table.actorUserId, table.at),
  index("admin_audit_target").on(table.targetUserId, table.at),
]);

// MT-2: invite codes for the approval gate. code stored hashed.
export const invites = sqliteTable("invites", {
  id: text("id").primaryKey(),
  codeHash: text("code_hash").notNull(),
  email: text("email"),
  role: text("role").notNull().default("learner"),
  expiresAt: integer("expires_at").notNull(),
  createdBy: text("created_by").notNull(),
  usedAt: integer("used_at"),
  usedBy: text("used_by"),
}, table => [
  uniqueIndex("invites_code_hash").on(table.codeHash),
]);

// MT-2: personal access tokens for learner MCP connectors (MVP; OAuth later).
// Stored hashed; revocable; bound to one tenant.
export const userTokens = sqliteTable("user_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  tokenHash: text("token_hash").notNull(),
  label: text("label"),
  createdAt: integer("created_at").notNull(),
  lastUsedAt: integer("last_used_at"),
  revokedAt: integer("revoked_at"),
}, table => [
  uniqueIndex("user_tokens_hash").on(table.tokenHash),
  index("user_tokens_user").on(table.userId),
]);

// MT-3 (design rev3.1 §4.7): append-only versioned consent trail. The current
// snapshot lives on users.consent_version/consent_at; this table is the history.
export const consentEvents = sqliteTable("consent_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").notNull(),
  version: text("version").notNull(),
  purpose: text("purpose").notNull(),
  at: integer("at").notNull(),
  withdrawnAt: integer("withdrawn_at"),
  ipHash: text("ip_hash"),
}, table => [
  index("consent_events_user").on(table.userId, table.at),
]);

// MT-3 (F8): resumable DSR export/delete jobs. cursor_json tracks per-table /
// per-prefix progress; manifest_json records deletion counts (no content).
export const dsrJobs = sqliteTable("dsr_jobs", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  kind: text("kind").notNull(), // 'export' | 'delete'
  status: text("status").notNull(), // 'pending' | 'running' | 'done' | 'failed'
  cursorJson: text("cursor_json", { mode: "json" }).$type<Record<string, unknown>>(),
  manifestJson: text("manifest_json", { mode: "json" }).$type<Record<string, unknown>>(),
  requestedBy: text("requested_by").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  finishedAt: integer("finished_at"),
}, table => [
  index("dsr_jobs_user").on(table.userId, table.createdAt),
  index("dsr_jobs_status").on(table.status, table.updatedAt),
]);

// MT-3: retention policy per data class. Seeded by the app; the scheduled
// handler reads it to purge expired R2 objects / D1 rows.
export const retentionPolicy = sqliteTable("retention_policy", {
  dataClass: text("data_class").primaryKey(),
  retentionDays: integer("retention_days").notNull(),
  action: text("action").notNull(), // 'delete' | 'anonymize'
  updatedAt: integer("updated_at").notNull(),
});

// MT-4 (B6/S12): per-tenant daily usage counters for quotas.
export const userUsageDaily = sqliteTable("user_usage_daily", {
  userId: text("user_id").notNull(),
  utcDay: text("utc_day").notNull(),
  submissions: integer("submissions").notNull().default(0),
  audioBytes: integer("audio_bytes").notNull().default(0),
  modelCalls: integer("model_calls").notNull().default(0),
  drillCalls: integer("drill_calls").notNull().default(0),
  drillAudioMs: integer("drill_audio_ms").notNull().default(0),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  primaryKey({ columns: [table.userId, table.utcDay] }),
]);

// MT-4 (S12): per-IP/domain anonymous throttle buckets.
export const rateLimitBuckets = sqliteTable("rate_limit_buckets", {
  bucketKey: text("bucket_key").primaryKey(),
  hits: integer("hits").notNull().default(0),
  windowStart: integer("window_start").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

// MT-4 (G9/F9): per-tenant daily metrics (counts/timings only, no content).
export const tenantMetricsDaily = sqliteTable("tenant_metrics_daily", {
  userId: text("user_id").notNull(),
  utcDay: text("utc_day").notNull(),
  queued: integer("queued").notNull().default(0),
  completed: integer("completed").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  blocked: integer("blocked").notNull().default(0),
  needsAttention: integer("needs_attention").notNull().default(0),
  costMicroCny: integer("cost_micro_cny").notNull().default(0),
  audioBytes: integer("audio_bytes").notNull().default(0),
  oldestQueuedAt: integer("oldest_queued_at"),
  lastActiveAt: integer("last_active_at"),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  primaryKey({ columns: [table.userId, table.utcDay] }),
  index("tenant_metrics_day").on(table.utcDay),
]);

// MT-5 (G4 / license gate): per-tenant model feature entitlements. Default deny:
// a missing/revoked row means the feature is OFF for that tenant.
export const userEntitlements = sqliteTable("user_entitlements", {
  userId: text("user_id").notNull(),
  feature: text("feature").notNull(), // 'detector_self_listen' | 'contrast_tts'
  grantedBy: text("granted_by").notNull(),
  grantedAt: integer("granted_at").notNull(),
  revokedAt: integer("revoked_at"),
}, table => [
  primaryKey({ columns: [table.userId, table.feature] }),
]);

// MT-4 (S19): service-level runner heartbeat (not attributed to one tenant).
export const serviceHeartbeats = sqliteTable("service_heartbeats", {
  serviceId: text("service_id").primaryKey(),
  generation: integer("generation").notNull().default(0),
  clientRunId: text("client_run_id"),
  startedAt: integer("started_at"),
  finishedAt: integer("finished_at"),
  lastSuccessAt: integer("last_success_at"),
  nextExpectedAt: integer("next_expected_at"),
  status: text("status").notNull(),
  detail: text("detail"),
  processed: integer("processed").notNull().default(0),
  updatedAt: integer("updated_at").notNull(),
});

// V2 workplace track — per-user published scenario catalog. Mirrors teacher_lessons
// (per-user publish via admin/coach) so every row carries user_id and the tenant
// tripwire applies unchanged. Content is content-addressed (sha256); the frozen
// review snapshot references the SHA, so a published scenario is immutable.
export const workplaceScenarios = sqliteTable("workplace_scenarios", {
  userId: text("user_id").notNull(),
  id: text("id").notNull(),
  version: text("version").notNull(),
  sha256: text("sha256").notNull(),
  surface: text("surface").notNull(),
  roleLens: text("role_lens").notNull(),
  payload: text("payload_json", { mode: "json" }).$type<import("@/lib/workplace/scenario").WorkplaceScenario>().notNull(),
  provenance: text("provenance").notNull().default("original"),
  createdAt: text("created_at").notNull(),
}, table => [
  primaryKey({ columns: [table.userId, table.id, table.version] }),
  uniqueIndex("workplace_scenarios_sha").on(table.userId, table.sha256),
  index("workplace_scenarios_surface").on(table.userId, table.surface),
]);

// V2 workplace track — per-user rehearsal assignments (weekly rehearsal packs,
// deliberately NOT the IELTS Day N schedule).
export const workplaceAssignments = sqliteTable("workplace_assignments", {
  userId: text("user_id").notNull(),
  scenarioId: text("scenario_id").notNull(),
  scenarioVersion: text("scenario_version").notNull(),
  weekKey: text("week_key").notNull(),
  state: text("state").notNull().default("assigned"),
  createdAt: text("created_at").notNull(),
}, table => [
  primaryKey({ columns: [table.userId, table.scenarioId, table.weekKey] }),
  index("workplace_assignments_week").on(table.userId, table.weekKey),
]);

// V3 A3: email allowlist for automatic tenant provisioning. The email is the
// key for "may create or promote a tenant", never an identity key: a new
// (iss, sub) with the same email is an identity conflict, not a rebind.
// features_json is recorded for later, but P0 provisioning only grants
// `workplace`; it never interprets this column.
export const accessAllowlist = sqliteTable("access_allowlist", {
  emailNormalized: text("email_normalized").primaryKey(),
  role: text("role").notNull().default("learner"), // learner | admin (admin only owner-writable)
  featuresJson: text("features_json").notNull().default('["workplace"]'),
  note: text("note"),
  createdBy: text("created_by").notNull(),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at"),
});

// V3 B1: global, read-only scenario catalog. Not a tenant table: it carries no
// user_id, is shared by every entitled learner, and is never deleted by DSR.
// The per-user `workplace_scenarios` rows still win for any id the user owns.
export const workplaceScenariosGlobal = sqliteTable("workplace_scenarios_global", {
  id: text("id").notNull(),
  version: text("version").notNull(),
  sha256: text("sha256").notNull(),
  surface: text("surface").notNull(),
  roleLens: text("role_lens").notNull(),
  level: text("level"),
  payload: text("payload_json", { mode: "json" }).$type<import("@/lib/workplace/scenario").WorkplaceScenario>().notNull(),
  provenance: text("provenance").notNull().default("original"),
  createdAt: text("created_at").notNull(),
}, table => [
  primaryKey({ columns: [table.id, table.version] }),
  uniqueIndex("wsg_sha").on(table.sha256),
  index("wsg_surface").on(table.surface, table.roleLens),
]);

// V3 D1: per-user workplace profile (zh_mode stays NULL until onboarding/settings
// explicitly sets 'all' | 'tap' | 'off'; playback_rate only stores 0.85 | 1 | 1.15).
export const workplaceProfile = sqliteTable("workplace_profile", {
  userId: text("user_id").primaryKey(),
  roleLens: text("role_lens"),
  startLevel: text("start_level"),
  zhMode: text("zh_mode"),
  playbackRate: real("playback_rate").notNull().default(1.0),
  weeklyMinutes: integer("weekly_minutes"),
  targetDate: text("target_date"),
  onboardedAt: integer("onboarded_at"),
  updatedAt: integer("updated_at").notNull(),
});

// V3 E3: per-user IELTS goals. Absent row falls back to app/goals.ts constants.
export const learnerGoals = sqliteTable("learner_goals", {
  userId: text("user_id").primaryKey(),
  exam: text("exam").notNull().default("Academic"),
  listening: real("listening").notNull().default(8.5),
  reading: real("reading").notNull().default(9.0),
  writing: real("writing").notNull().default(8.5),
  speaking: real("speaking").notNull().default(7.5),
  overall: real("overall").notNull().default(8.5),
  targetDate: text("target_date"),
  updatedAt: integer("updated_at").notNull(),
});

// V3 C2: persistent circuit breaker for the cloud review executor across isolates.
export const executorCircuitState = sqliteTable("executor_circuit_state", {
  name: text("name").primaryKey(),
  consecutiveFailures: integer("consecutive_failures").notNull().default(0),
  openUntil: integer("open_until"),
  lastError: text("last_error"),
  updatedAt: integer("updated_at").notNull(),
});

// Pronunciation Correction Phase 1 (multi-tenant): per-user target queue,
// HVPT ear-training attempts, and drill assessment logs.
export const pronunciationTargets = sqliteTable("pronunciation_targets", {
  userId: text("user_id").notNull(),
  expected: text("expected").notNull(),
  actual: text("actual").notNull(),
  priorityScore: real("priority_score").notNull().default(1.0),
  stage: text("stage").notNull().default("ear_training"),
  earAccuracy: real("ear_accuracy"),
  drillPassCount: integer("drill_pass_count").notNull().default(0),
  source: text("source").notNull().default("hvpt_baseline"),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  primaryKey({ columns: [table.userId, table.expected, table.actual] }),
  index("pronunciation_targets_user_stage").on(table.userId, table.stage, table.priorityScore),
]);

export const hvptAttempts = sqliteTable("hvpt_attempts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  pairKey: text("pair_key").notNull(),
  stimulusId: text("stimulus_id").notNull(),
  chosen: text("chosen").notNull(),
  correct: integer("correct", { mode: "boolean" }).notNull(),
  latencyMs: integer("latency_ms"),
  createdAt: integer("created_at").notNull(),
}, table => [
  index("hvpt_attempts_user_pair").on(table.userId, table.pairKey, table.createdAt),
]);

export const drillAssessments = sqliteTable("drill_assessments", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  targetKey: text("target_key").notNull(),
  sourceKind: text("source_kind").notNull(),
  itemId: text("item_id").notNull(),
  engine: text("engine").notNull().default("self_listen_only"),
  locale: text("locale").notNull().default("en-US"),
  accuracyScore: real("accuracy_score"),
  prosodyScore: real("prosody_score"),
  phonemesJson: text("phonemes_json", { mode: "json" }).$type<Record<string, unknown>>(),
  audioMs: integer("audio_ms").notNull().default(0),
  costMicroCny: integer("cost_micro_cny").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  settledAt: integer("settled_at"),
}, table => [
  index("drill_assessments_user_target").on(table.userId, table.targetKey, table.createdAt),
]);

// Phase C: server-authorized direct Azure Speech SDK drill sessions.
export const drillSessions = sqliteTable("drill_sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  utcDay: text("utc_day").notNull(),
  sourceKind: text("source_kind").notNull(),
  itemId: text("item_id").notNull(),
  targetKey: text("target_key").notNull(),
  referenceText: text("reference_text").notNull(),
  reservedMs: integer("reserved_ms").notNull(),
  reservedCostMicroCny: integer("reserved_cost_micro_cny").notNull(),
  status: text("status").notNull().default("reserved"),
  azureRequestId: text("azure_request_id"),
  createdAt: integer("created_at").notNull(),
  resolvedAt: integer("resolved_at"),
}, table => [
  index("drill_sessions_user_status").on(table.userId, table.status, table.createdAt),
]);
