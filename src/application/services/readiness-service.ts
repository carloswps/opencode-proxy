import { Env } from '../../infrastructure/configuration/env';

const UPSTREAM_MODELS_URL = 'https://opencode.ai/inference/go/v1/models';
const UPSTREAM_TIMEOUT_MS = 3000;
const GATEWAY_USER_AGENT = 'opencode-local-proxy/1.0.0';

export interface UpstreamCheck {
  reachable: boolean;
  status?: number;
  latencyMs: number;
}

export interface ReadinessResult {
  ready: boolean;
  missing: string[];
  upstream: UpstreamCheck | null;
}

export const checkReadiness = async (env: Env): Promise<ReadinessResult> => {
  const missing: string[] = [];

  if (!env.PROXY_API_KEY) {
    missing.push('PROXY_API_KEY');
  }

  if (!env.PROXY_API_KEY) {
    missing.push('OPENCODE_API_KEY');
  }

  if (missing.length > 0) {
    return { ready: false, missing, upstream: null };
  }

  const start = Date.now();
  try {
    const res = await fetch(UPSTREAM_MODELS_URL, {
      headers: {
        authorization: `Bearer ${env.OPENCODE_API_KEY}`,
        'user-agent': GATEWAY_USER_AGENT,
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    return {
      ready: res.ok,
      missing: [],
      upstream: {
        reachable: res.ok,
        status: res.status,
        latencyMs: Date.now() - start,
      },
    };
  } catch {
    return {
      ready: false,
      missing: [],
      upstream: {
        reachable: false,
        latencyMs: Date.now() - start,
      },
    };
  }
};
