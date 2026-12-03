import { isModelAllowed } from "../../domain/models/model-access";
import type { Env } from "../../infrastructure/configuration/env";
import { readRuntimeConfig } from "../../infrastructure/configuration/runtime-config";
import { forwardToOpenCodeGo } from "../../infrastructure/providers/opencode-go";
import { errorResponse } from "../../shared/http/api-response";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function readRequestedModel(request: Request): Promise<string | null> {
  if (!request.body) return null;

  try {
    const payload: unknown = await request.clone().json();
    return isRecord(payload) && typeof payload.model === "string"
      ? payload.model
      : null;
  } catch {
    return null;
  }
}

async function filterAllowedModels(
  response: Response,
  allowedModels: readonly string[],
): Promise<Response> {
  if (!response.ok) return response;

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !Array.isArray(payload.data)) return response;

  const data = payload.data.filter(
    (model) =>
      isRecord(model) &&
      typeof model.id === "string" &&
      isModelAllowed(allowedModels, model.id),
  );

  const headers = new Headers(response.headers);
  headers.delete("content-length");

  return Response.json(
    { ...payload, data },
    { status: response.status, headers },
  );
}

export async function fetchGoModels(env: Env): Promise<Response> {
  if (!env.OPENCODE_API_KEY) {
    return errorResponse(
      503,
      "PROVIDER_NOT_CONFIGURED",
      "OpenCode Go is not configured",
    );
  }

  try {
    const response = await forwardToOpenCodeGo(
      new Request("https://gateway.internal/v1/models"),
      env.OPENCODE_API_KEY,
      "models",
    );
    const { allowedModels } = readRuntimeConfig(env);

    return allowedModels.length === 0
      ? response
      : await filterAllowedModels(response, allowedModels);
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
    | {
        type: "gemini";
        model: string;
        action: "generateContent" | "streamGenerateContent";
      },
): Promise<Response> {
  if (!env.OPENCODE_API_KEY) {
    return errorResponse(
      503,
      "PROVIDER_NOT_CONFIGURED",
      "OpenCode Go is not configured",
    );
  }

  const { allowedModels } = readRuntimeConfig(env);
  if (allowedModels.length > 0) {
    const requestedModel =
      typeof endpoint === "object"
        ? endpoint.model
        : await readRequestedModel(request);

    if (requestedModel && !isModelAllowed(allowedModels, requestedModel)) {
      return errorResponse(
        403,
        "MODEL_NOT_ALLOWED",
        `Model "${requestedModel}" is not allowed by this gateway`,
      );
    }
  }

  try {
    return await forwardToOpenCodeGo(request, env.OPENCODE_API_KEY, endpoint);
  } catch {
    return errorResponse(502, "UPSTREAM_ERROR", "OpenCode Go request failed");
  }
}

export function createGoChatCompletion(
  request: Request,
  env: Env,
): Promise<Response> {
  return forwardGoRequest(request, env, "chat-completions");
}

export function createGoResponse(
  request: Request,
  env: Env,
): Promise<Response> {
  return forwardGoRequest(request, env, "responses");
}

export function createGoMessage(request: Request, env: Env): Promise<Response> {
  return forwardGoRequest(request, env, "messages");
}

export function createGoEmbedding(
  request: Request,
  env: Env,
): Promise<Response> {
  return forwardGoRequest(request, env, "embeddings");
}

export function createGoDecision(
  request: Request,
  env: Env,
): Promise<Response> {
  return forwardGoRequest(request, env, "decisions");
}

export function createGoSystemOne(
  request: Request,
  env: Env,
): Promise<Response> {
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
