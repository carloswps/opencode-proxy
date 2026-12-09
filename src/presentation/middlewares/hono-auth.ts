import { createMiddleware } from 'hono/factory';
import { Env } from '../../infrastructure/configuration/env';
import { errorResponse } from '../../shared/http/api-response';
import { hasMatchingKey, readApiKey } from './proxy-authentication';

export const authMiddleware = createMiddleware<{ Bindings: Env }>(async (c, next) => {
  if (!c.env.PROXY_API_KEY) {
    return errorResponse(
      503,
      'AUTHENTICATION_NOT_CONFIGURED',
      'Proxy authentication is not configured',
    );
  }

  const token = readApiKey(c.req.raw);
  if (!token || !(await hasMatchingKey(token, c.env.PROXY_API_KEY))) {
    return errorResponse(
      401,
      'UNAUTHORIZED',
      'A valid Bearer token, x-api-key or x-goog-api-key is required',
    );
  }

  await next();
});
