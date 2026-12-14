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

export interface ClientProfile {
  name: string;
  key?: string;
  rateLimit?: number;
}

export const checkReadiness = async (env: Env): Promise<ReadinessResult> => {
  const missing: string[] = [];

  if (!env.PROXY_API_KEY) {
    missing.push('PROXY_API_KEY');
  }

  if (!env.OPENCODE_API_KEY) {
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

export class ProxyClientConfigError extends Error {
  constructor(message = 'Invalid PROXY_CLIENTS configuration') {
    super(message);
    this.name = 'ProxyClientConfigError';
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

export function parseClientProfiles(env: Env): readonly ClientProfile[] {
  const raw = env.PROXY_CLIENTS?.trim();
  const legacyKey = env.PROXY_API_KEY?.trim();
  const legacyProfile: ClientProfile | null = legacyKey
    ? { name: 'default', key: legacyKey }
    : null;

  if (!raw) {
    return legacyProfile ? [legacyProfile] : [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ProxyClientConfigError();
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new ProxyClientConfigError();
  }

  const names = new Set<string>();
  const keys = new Set<string>();
  if (legacyProfile && legacyProfile?.key) {
    names.add(legacyProfile.name);
    keys.add(legacyProfile.key);
  }

  const profiles: ClientProfile[] = [];
  for (const entry of parsed) {
    if (!isRecord(entry)) {
      throw new ProxyClientConfigError();
    }

    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    const key = typeof entry.key === 'string' ? entry.key.trim() : '';

    if (!name || !key || names.has(name) || keys.has(key)) {
      throw new ProxyClientConfigError();
    }

    let rateLimit: number | undefined;
    if ('rateLimit' in entry && entry.rateLimit !== undefined) {
      const value = entry.rateLimit;
      if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
        throw new ProxyClientConfigError();
      }
      rateLimit = value;
    }

    names.add(name);
    keys.add(key);
    profiles.push(
      rateLimit === undefined
        ? {
            name,
            key,
          }
        : { name, key, rateLimit },
    );
  }

  return legacyProfile ? [...profiles, legacyProfile] : profiles;
}
