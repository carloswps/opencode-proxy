const OPENCODE_GO_BASE_URL = "https://opencode.ai/inference/go";
const GATEWAY_USER_AGENT = "opencode-local-proxy/0.1.0";
const FORWARDED_REQUEST_HEADERS = [
  "accept",
  "anthropic-beta",
  "anthropic-version",
  "content-type",
  "x-opencode-session",
] as const;
const FORWARDED_RESPONSE_HEADERS = [
  "cache-control",
  "content-type",
  "retry-after",
  "x-request-id",
] as const;

type GoEndpoint =
  | "models"
  | "chat-completions"
  | "responses"
  | "messages"
  | "embeddings"
  | "decisions"
  | "systemone"
  | { type: "gemini"; model: string; action: "generateContent" | "streamGenerateContent" };

function upstreamUrl(endpoint: GoEndpoint): URL {
  if (typeof endpoint === "object") {
    const model = encodeURIComponent(endpoint.model);
    return new URL(
      `${OPENCODE_GO_BASE_URL}/google/v1beta/models/${model}:${endpoint.action}`,
    );
  }

  const paths: Record<Exclude<GoEndpoint, { type: "gemini" }>, string> = {
    models: "/v1/models",
    "chat-completions": "/openai/v1/chat/completions",
    responses: "/openai/v1/responses",
    messages: "/anthropic/v1/messages",
    embeddings: "/openai/v1/embeddings",
    decisions: "/openai/v1/decisions",
    systemone: "/systemone/v1/systemone",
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

  const url = upstreamUrl(endpoint);
  if (typeof endpoint === "object") {
    const requestedFormat = new URL(request.url).searchParams.get("alt");
    if (requestedFormat === "sse") {
      url.searchParams.set("alt", requestedFormat);
    }
  }

  const upstream = await fetch(url, init);
  return createDownstreamResponse(upstream);
}
