import { handleHealth } from "./health";

export function routeRequest(request: Request): Response {
  const { pathname } = new URL(request.url);

  if (request.method === "GET" && pathname === "/health") {
    return handleHealth();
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
