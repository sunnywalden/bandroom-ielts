/**
 * Browser WebSocket client for stream-while-recording assessment
 * (`/api/pronunciation/drill-ws`). Sends s16le 16 kHz mono PCM frames while the
 * learner speaks, then the text frame "end" on release. The server answers with
 * one `{status, body}` text frame, exposed here as a synthetic `Response` so the
 * UI can share handling with the fetch paths.
 */
export interface DrillSocket {
  send(bytes: Uint8Array): void;
  end(): void;
  abort(): void;
  result: Promise<Response>;
}

export function supportsWebSocket(): boolean {
  return typeof WebSocket !== 'undefined';
}

export function openDrillSocket(params: { account: string; sourceKind: string; itemId: string }): DrillSocket {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const qs = new URLSearchParams({ account: params.account, kind: params.sourceKind, item: params.itemId });
  const ws = new WebSocket(`${proto}//${location.host}/api/pronunciation/drill-ws?${qs.toString()}`);
  ws.binaryType = 'arraybuffer';
  const queue: Array<Uint8Array | 'end'> = [];
  let open = false;
  let settled = false;
  let resolveResult!: (r: Response) => void;
  let rejectResult!: (e: unknown) => void;
  const result = new Promise<Response>((resolve, reject) => {
    resolveResult = resolve;
    rejectResult = reject;
  });
  result.catch(() => {});

  const flush = () => {
    for (const item of queue.splice(0)) {
      if (item === 'end') ws.send('end');
      else ws.send(item);
    }
  };
  ws.addEventListener('open', () => {
    open = true;
    flush();
  });
  ws.addEventListener('message', event => {
    if (settled || typeof event.data !== 'string') return;
    settled = true;
    try {
      const { status, body } = JSON.parse(event.data) as { status: number; body: unknown };
      resolveResult(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
    } catch (error) {
      rejectResult(error);
    }
  });
  const fail = () => {
    if (settled) return;
    settled = true;
    rejectResult(new Error('ws_failed'));
  };
  ws.addEventListener('error', fail);
  ws.addEventListener('close', fail);

  return {
    send(bytes) {
      if (open) ws.send(bytes);
      else queue.push(bytes);
    },
    end() {
      if (open) ws.send('end');
      else queue.push('end');
    },
    abort() {
      settled = true;
      try {
        ws.close();
      } catch {
        // ignore
      }
    },
    result,
  };
}
