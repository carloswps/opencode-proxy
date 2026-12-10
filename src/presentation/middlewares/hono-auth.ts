import { createMiddleware } from 'hono/factory';
import { Env } from '../../infrastructure/configuration/env';
import { errorResponse } from '../../shared/http/api-response';

const readApiKey = (request: Request): string | null => {
  const authorization = request.headers.get('authorization');
  const match = authorization?.match(/^Bearer ([^\s]+)$/i);
  if (match?.[1]) return match[1];

  const anthropicKey = request.headers.get('x-api-key')?.trim();
  if (anthropicKey) return anthropicKey;

  const googleKey = request.headers.get('x-goog-api-key')?.trim();
  if (googleKey) return googleKey;

  return null;
};

const sha256 = async (value: string): Promise<Uint8Array> => {
  const bytes = new TextEncoder().encode(value);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
};

const hasMatchingKey = async (provided: string, expected: string): Promise<boolean> => {
  const [providedDigest, expectedDigest] = await Promise.all([sha256(provided), sha256(expected)]);

  let difference = 0;
  for (let index = 0; index < providedDigest.length; index += 1) {
    difference |= providedDigest[index]! ^ expectedDigest[index]!;
  }

  return difference === 0;
};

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
