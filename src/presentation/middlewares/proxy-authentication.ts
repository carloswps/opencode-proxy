import type { Env } from '../../infrastructure/configuration/env';
import { errorResponse } from '../../shared/http/api-response';

export function readApiKey(request: Request): string | null {
  const authorization = request.headers.get('authorization');
  const match = authorization?.match(/^Bearer ([^\s]+)$/i);
  if (match?.[1]) return match[1];

  const anthropicKey = request.headers.get('x-api-key')?.trim();
  if (anthropicKey) return anthropicKey;

  const googleKey = request.headers.get('x-goog-api-key')?.trim();
  if (googleKey) return googleKey;

  return null;
}

async function sha256(value: string): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(value);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
}

export async function hasMatchingKey(provided: string, expected: string): Promise<boolean> {
  const [providedDigest, expectedDigest] = await Promise.all([sha256(provided), sha256(expected)]);

  let difference = 0;
  for (let index = 0; index < providedDigest.length; index += 1) {
    difference |= providedDigest[index]! ^ expectedDigest[index]!;
  }

  return difference === 0;
}

export async function authenticateProxyRequest(
  request: Request,
  env: Env,
): Promise<Response | null> {
  if (!env.PROXY_API_KEY) {
    return errorResponse(
      503,
      'AUTHENTICATION_NOT_CONFIGURED',
      'Proxy authentication is not configured',
    );
  }

  const token = readApiKey(request);
  if (!token || !(await hasMatchingKey(token, env.PROXY_API_KEY))) {
    return errorResponse(
      401,
      'UNAUTHORIZED',
      'A valid Bearer token, x-api-key or x-goog-api-key is required',
    );
  }

  return null;
}
