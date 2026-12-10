import { createMiddleware } from 'hono/factory';
import { Env } from '../../infrastructure/configuration/env';
import {
  readRuntimeConfig,
  RuntimeConfig,
} from '../../infrastructure/configuration/runtime-config';

const CORS_ALLOW_METHODS = 'GET, POST, OPTIONS';
const CORS_ALLOW_HEADERS =
  'authorization, content-type, anthropic-version, anthropic-beta, x-opencode-session, x-api-key, x-goog-api-key';
const CORS_MAX_AGE = '86400';

const isOriginAllowed = (origin: string, allowedOrigins: readonly string[]): boolean => {
  return (
    allowedOrigins.length === 0 || allowedOrigins.includes('*') || allowedOrigins.includes(origin)
  );
};

const resolveCorsHeaders = (request: Request, config: RuntimeConfig): Headers => {
  const headers = new Headers();
  const origin = request.headers.get('origin');
  if (!origin || !isOriginAllowed(origin, config.corsAllowedOrigins)) {
    return headers;
  }

  const wildcard =
    config.corsAllowedOrigins.length === 0 || config.corsAllowedOrigins.includes('*');

  headers.set('access-control-allow-origin', wildcard ? '*' : origin);
  if (!wildcard) {
    headers.set('vary', 'Origin');
  }
  headers.set('access-control-allow-methods', CORS_ALLOW_METHODS);
  headers.set('access-control-allow-headers', CORS_ALLOW_HEADERS);
  headers.set('access-control-max-age', CORS_MAX_AGE);

  return headers;
};

export const corsMiddleware = createMiddleware<{ Bindings: Env }>(async (c, next) => {
  const config = readRuntimeConfig(c.env);
  const corsHeaders = resolveCorsHeaders(c.req.raw, config);

  if (c.req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  await next();

  if (corsHeaders.has('access-control-allow-origin')) {
    corsHeaders.forEach((value, name) => c.res.headers.set(name, value));
  }
});
