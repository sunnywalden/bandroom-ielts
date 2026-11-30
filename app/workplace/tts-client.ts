// V2 meeting simulation — fetch TTS audio for a scripted say turn. The server
// reads the published turn text (client sends only indices); returns audio bytes.
export async function fetchMeetingTts(
  account: string,
  scenarioId: string,
  scenarioVersion: string,
  taskIndex: number,
  turnIndex: number,
): Promise<Blob> {
  const res = await fetch("/api/workplace/tts", {
    method: "POST",
    // The route binds the request to the caller via X-Bandroom-Account (428
    // without it) — same contract as the recording upload client.
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": account },
    body: JSON.stringify({ scenarioId, scenarioVersion, taskIndex, turnIndex }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(data.error ?? "tts_unavailable");
  }
  return res.blob();
}
