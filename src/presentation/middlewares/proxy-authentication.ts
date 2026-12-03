import type { Env } from "../../infrastructure/configuration/env";

function errorResponse(
  status: number,
  code: string,
  message: string,
): Response {
  return Response.json(
    {
      success: false,
      data: null,
      error: { code, message },
    },
    { status },
  );
}

function readBearerToken(request: Request): string | null {
  const authorization = request.headers.get("authorization");
  const match = authorization?.match(/^Bearer ([^\s]+)$/i);

  return match?.[1] ?? null;
}

async function sha256(value: string): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(value);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}

async function hasMatchingKey(provided: string, expected: string): Promise<boolean> {
  const [providedDigest, expectedDigest] = await Promise.all([
    sha256(provided),
    sha256(expected),
  ]);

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
      "AUTHENTICATION_NOT_CONFIGURED",
      "Proxy authentication is not configured",
    );
  }

  const token = readBearerToken(request);
  if (!token || !(await hasMatchingKey(token, env.PROXY_API_KEY))) {
    return errorResponse(
      401,
      "UNAUTHORIZED",
      "A valid Bearer token is required",
    );
  }

  return null;
}
