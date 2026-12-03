const OPENCODE_GO_BASE_URL = "https://opencode.ai/inference/go";
const GATEWAY_USER_AGENT = "opencode-local-proxy/0.1.0";
const FORWARDED_REQUEST_HEADERS = ["accept", "content-type", "x-opencode-session"] as const;
const FORWARDED_RESPONSE_HEADERS = [
  "cache-control",
  "content-type",
  "retry-after",
  "x-request-id",
] as const;

type GoEndpoint = "models" | "chat-completions" | "responses";

function upstreamUrl(endpoint: GoEndpoint): URL {
  const paths: Record<GoEndpoint, string> = {
    models: "/v1/models",
    "chat-completions": "/openai/v1/chat/completions",
    responses: "/openai/v1/responses",
  };
  const path = paths[endpoint];
  return new URL(`${OPENCODE_GO_BASE_URL}${path}`);
}

function createUpstreamHeaders(request: Request, apiKey: string): Headers {
  const headers = new Headers({
    authorization: `Bearer ${apiKey}`,
    "user-agent": GATEWAY_USER_AGENT,
  });

  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  return headers;
}

function createDownstreamResponse(upstream: Response): Response {
  const headers = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
}

export async function forwardToOpenCodeGo(
  request: Request,
  apiKey: string,
  endpoint: GoEndpoint,
): Promise<Response> {
  const headers = createUpstreamHeaders(request, apiKey);
  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: "manual",
  };

  if (request.method !== "GET") {
    init.body = request.body;
  }

  const upstream = await fetch(upstreamUrl(endpoint), init);
  return createDownstreamResponse(upstream);
}
