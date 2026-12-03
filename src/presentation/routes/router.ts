import type { Env } from "../../infrastructure/configuration/env";
import { authenticateProxyRequest } from "../middlewares/proxy-authentication";
import { handleHealth } from "./health";

export async function routeRequest(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);

  if (request.method === "GET" && pathname === "/health") {
    return handleHealth();
  }

  const authenticationError = await authenticateProxyRequest(request, env);
  if (authenticationError) {
    return authenticationError;
  }

  return Response.json(
    {
      success: false,
      data: null,
      error: {
        code: "NOT_FOUND",
        message: "Route not found",
      },
    },
    { status: 404 },
  );
}
