import { successResponse } from "../../shared/http/api-response";

export function handleHealth(): Response {
  return successResponse({ status: "ok" });
}
