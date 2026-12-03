import type { Env } from "../../infrastructure/configuration/env";
import { readRuntimeConfig } from "../../infrastructure/configuration/runtime-config";
import {
  applyCorsHeaders,
  handleCorsPreflight,
} from "../middlewares/cors";
import { authenticateProxyRequest } from "../middlewares/proxy-authentication";
import {
  createGoChatCompletion,
  createGoDecision,
  createGoEmbedding,
  createGoGeminiRequest,
  createGoMessage,
  createGoResponse,
  createGoSystemOne,
  fetchGoModels,
} from "../../application/services/opencode-go-service";
import { errorResponse } from "../../shared/http/api-response";
import { handleHealth } from "./health";
import { handleOpenApi } from "./openapi";

async function dispatch(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);

  if (request.method === "GET" && pathname === "/health") {
    return handleHealth();
  }

  if (request.method === "GET" && pathname === "/openapi.json") {
    return handleOpenApi();
  }

  const authenticationError = await authenticateProxyRequest(request, env);
  if (authenticationError) {
    return authenticationError;
  }

  if (request.method === "GET" && pathname === "/v1/models") {
    return fetchGoModels(env);
  }

  if (request.method === "POST" && pathname === "/v1/chat/completions") {
    return createGoChatCompletion(request, env);
  }

  if (request.method === "POST" && pathname === "/v1/responses") {
    return createGoResponse(request, env);
  }

  if (request.method === "POST" && pathname === "/v1/messages") {
    return createGoMessage(request, env);
  }

  if (request.method === "POST" && pathname === "/v1/embeddings") {
    return createGoEmbedding(request, env);
  }

  if (request.method === "POST" && pathname === "/v1/decisions") {
    return createGoDecision(request, env);
  }

  if (request.method === "POST" && pathname === "/v1/systemone") {
    return createGoSystemOne(request, env);
  }

  const geminiRoute = pathname.match(
    /^\/v1beta\/models\/([^/:]+):(generateContent|streamGenerateContent)$/,
  );
  if (request.method === "POST" && geminiRoute) {
    return createGoGeminiRequest(
      request,
      env,
      decodeURIComponent(geminiRoute[1]!),
      geminiRoute[2] as "generateContent" | "streamGenerateContent",
    );
  }

  return errorResponse(404, "NOT_FOUND", "Route not found");
}

export async function routeRequest(
  request: Request,
  env: Env,
): Promise<Response> {
  const config = readRuntimeConfig(env);

  if (request.method === "OPTIONS") {
    return handleCorsPreflight(request, config);
  }

  const response = await dispatch(request, env);
  return applyCorsHeaders(response, request, config);
}
