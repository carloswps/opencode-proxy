import { createMiddleware } from 'hono/factory';
import { Env } from '../../infrastructure/configuration/env';
import { readRuntimeConfig } from '../../infrastructure/configuration/runtime-config';
import { resolveCorsHeaders } from './cors';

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
