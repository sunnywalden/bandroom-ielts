// V2 workplace voice channel — client upload helper. Purpose-bound POST to the
// workplace recording route; the returned id is what /api/workplace/attempt
// binds against (R2 metadata purpose + scenarioId + optional turnIndex).
export async function uploadWorkplaceTake(
  blob: Blob,
  account: string,
  scenarioId: string,
  turnIndex?: number,
): Promise<string> {
  const headers: Record<string, string> = {
    "Content-Type": blob.type || "audio/webm",
    "X-Bandroom-Account": account,
    "X-Bandroom-Scenario": scenarioId,
  };
  if (turnIndex !== undefined) headers["X-Bandroom-Turn"] = String(turnIndex);
  const res = await fetch("/api/workplace/recording", { method: "POST", headers, body: blob });
  const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
  if (!res.ok || !data.id) throw new Error(data.error ?? "upload_failed");
  return data.id;
}
