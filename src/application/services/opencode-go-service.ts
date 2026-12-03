import type { Env } from "../../infrastructure/configuration/env";
import { forwardToOpenCodeGo } from "../../infrastructure/providers/opencode-go";

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json(
    { success: false, data: null, error: { code, message } },
    { status },
  );
}

export async function fetchGoModels(env: Env): Promise<Response> {
  if (!env.OPENCODE_API_KEY) {
    return errorResponse(503, "PROVIDER_NOT_CONFIGURED", "OpenCode Go is not configured");
  }

  try {
    return await forwardToOpenCodeGo(
      new Request("https://gateway.internal/v1/models"),
      env.OPENCODE_API_KEY,
      "models",
    );
  } catch {
    return errorResponse(502, "UPSTREAM_ERROR", "OpenCode Go request failed");
  }
}

async function forwardGoRequest(
  request: Request,
  env: Env,
  endpoint:
    | "chat-completions"
    | "responses"
    | "messages"
    | "embeddings"
    | "decisions"
    | "systemone"
    | { type: "gemini"; model: string; action: "generateContent" | "streamGenerateContent" },
): Promise<Response> {
  if (!env.OPENCODE_API_KEY) {
    return errorResponse(503, "PROVIDER_NOT_CONFIGURED", "OpenCode Go is not configured");
  }

  const sessionId = request.headers.get("x-opencode-session")?.trim();
  if (!sessionId) {
    return errorResponse(
      400,
      "SESSION_ID_REQUIRED",
      "The x-opencode-session header is required",
    );
  }

  try {
    return await forwardToOpenCodeGo(request, env.OPENCODE_API_KEY, endpoint);
  } catch {
    return errorResponse(502, "UPSTREAM_ERROR", "OpenCode Go request failed");
  }
}

export function createGoChatCompletion(request: Request, env: Env): Promise<Response> {
  return forwardGoRequest(request, env, "chat-completions");
}

export function createGoResponse(request: Request, env: Env): Promise<Response> {
  return forwardGoRequest(request, env, "responses");
}

export function createGoMessage(request: Request, env: Env): Promise<Response> {
  return forwardGoRequest(request, env, "messages");
}

export function createGoEmbedding(request: Request, env: Env): Promise<Response> {
  return forwardGoRequest(request, env, "embeddings");
}

export function createGoDecision(request: Request, env: Env): Promise<Response> {
  return forwardGoRequest(request, env, "decisions");
}

export function createGoSystemOne(request: Request, env: Env): Promise<Response> {
  return forwardGoRequest(request, env, "systemone");
}

export function createGoGeminiRequest(
  request: Request,
  env: Env,
  model: string,
  action: "generateContent" | "streamGenerateContent",
): Promise<Response> {
  return forwardGoRequest(request, env, { type: "gemini", model, action });
}
