/**
 * Phase C0/C1: Short-lived Azure Speech STS Authorization Token issuer.
 *
 * Review R4 closure:
 *  - Azure STS tokens live for 10 minutes; we cache in Worker isolate memory for
 *    at most 7 minutes (`STS_CACHE_TTL_MS`) so any token handed to a browser
 *    always has >= 3 minutes of remaining validity (preventing mid-recording 401s).
 *  - Never logs `AZURE_SPEECH_KEY` or the issued bearer token.
 */
import { AzureAssessmentError, type AzureConfig } from "./azure-pronunciation";

export const STS_TOKEN_TTL_MS = 10 * 60_000;
export const STS_CACHE_TTL_MS = 7 * 60_000;
const STS_TIMEOUT_MS = 5_000;

export interface IssuedStsToken {
  token: string;
  region: string;
  expiresAt: number;
  cached: boolean;
}

type CacheEntry = {
  cacheKey: string;
  token: string;
  region: string;
  issuedAt: number;
  expiresAt: number;
};

let cachedEntry: CacheEntry | null = null;

/** Test helper to reset isolate cache cleanly. */
export function clearStsTokenCache(): void {
  cachedEntry = null;
}

function buildStsUrl(config: AzureConfig): string {
  if (config.endpoint) {
    return `${config.endpoint.replace(/\/$/, "")}/sts/v1.0/issueToken`;
  }
  return `https://${config.region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`;
}

export async function issueAzureStsToken(
  config: AzureConfig,
  fetchImpl: typeof fetch = fetch,
  now = Date.now(),
): Promise<IssuedStsToken> {
  const url = buildStsUrl(config);
  const cacheKey = `${config.region}|${url}`;
  if (
    cachedEntry &&
    cachedEntry.cacheKey === cacheKey &&
    now - cachedEntry.issuedAt < STS_CACHE_TTL_MS &&
    cachedEntry.expiresAt - now > 180_000
  ) {
    return {
      token: cachedEntry.token,
      region: cachedEntry.region,
      expiresAt: cachedEntry.expiresAt,
      cached: true,
    };
  }

  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": config.key,
        "Content-Length": "0",
      },
      signal: AbortSignal.timeout(STS_TIMEOUT_MS),
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    throw new AzureAssessmentError(
      isTimeout ? "azure_sts_timeout" : "azure_sts_network_error",
      "无法获取短时语音评测凭证，将自动回退至代理通道。",
      true,
    );
  }

  if (!res.ok) {
    throw new AzureAssessmentError(
      `azure_sts_http_${res.status}`,
      `获取短时语音评测凭证失败 (${res.status})`,
      res.status === 429 || res.status >= 500,
      res.status,
    );
  }

  const token = (await res.text()).trim();
  if (!token) {
    throw new AzureAssessmentError("azure_sts_empty", "语音评测凭证为空。", true);
  }

  const expiresAt = now + STS_TOKEN_TTL_MS;
  cachedEntry = { cacheKey, token, region: config.region, issuedAt: now, expiresAt };
  return { token, region: config.region, expiresAt, cached: false };
}
