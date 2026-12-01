// V2 meeting & phrase TTS client — server-authoritative synthesis (client sends
// only published scenario indices; server reads text & caches in R2 by SHA).
export async function fetchMeetingTts(
  account: string,
  scenarioId: string,
  scenarioVersion: string,
  taskIndex: number,
  turnIndex: number,
): Promise<Blob> {
  const res = await fetch("/api/workplace/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": account },
    body: JSON.stringify({ scenarioId, scenarioVersion, taskIndex, turnIndex }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(data.error ?? "tts_unavailable");
  }
  return res.blob();
}

export async function fetchWorkplaceItemTts(
  account: string,
  scenarioId: string,
  scenarioVersion: string,
  kind: "phrase" | "collocation" | "register",
  index: number,
  rung?: "direct" | "softened" | "diplomatic",
): Promise<Blob> {
  const res = await fetch("/api/workplace/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": account },
    body: JSON.stringify({
      scenarioId,
      scenarioVersion,
      kind,
      index,
      ...(rung ? { rung } : {}),
    }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(data.error ?? "tts_unavailable");
  }
  return res.blob();
}
