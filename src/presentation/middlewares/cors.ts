import type { RuntimeConfig } from "../../infrastructure/configuration/runtime-config";

const CORS_ALLOW_METHODS = "GET, POST, OPTIONS";
const CORS_ALLOW_HEADERS =
  "authorization, content-type, anthropic-version, anthropic-beta, x-opencode-session, x-api-key, x-goog-api-key";
const CORS_MAX_AGE = "86400";

function isOriginAllowed(
  origin: string,
  allowedOrigins: readonly string[],
): boolean {
  return (
    allowedOrigins.length === 0 ||
    allowedOrigins.includes("*") ||
    allowedOrigins.includes(origin)
  );
}

export function resolveCorsHeaders(
  request: Request,
  config: RuntimeConfig,
): Headers {
  const headers = new Headers();
  const origin = request.headers.get("origin");
  if (!origin || !isOriginAllowed(origin, config.corsAllowedOrigins)) {
    return headers;
  }

  const wildcard =
    config.corsAllowedOrigins.length === 0 ||
    config.corsAllowedOrigins.includes("*");

  headers.set("access-control-allow-origin", wildcard ? "*" : origin);
  if (!wildcard) {
    headers.set("vary", "Origin");
  }
  headers.set("access-control-allow-methods", CORS_ALLOW_METHODS);
  headers.set("access-control-allow-headers", CORS_ALLOW_HEADERS);
  headers.set("access-control-max-age", CORS_MAX_AGE);

  return headers;
}

export function handleCorsPreflight(
  request: Request,
  config: RuntimeConfig,
): Response {
  return new Response(null, {
    status: 204,
    headers: resolveCorsHeaders(request, config),
  });
}

export function applyCorsHeaders(
  response: Response,
  request: Request,
  config: RuntimeConfig,
): Response {
  const corsHeaders = resolveCorsHeaders(request, config);
  if (!corsHeaders.has("access-control-allow-origin")) {
    return response;
  }

  const headers = new Headers(response.headers);
  corsHeaders.forEach((value, name) => headers.set(name, value));

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
