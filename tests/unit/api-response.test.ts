import { describe, expect, it } from "vitest";
import {
  errorResponse,
  successResponse,
} from "../../src/shared/http/api-response";

describe("api-response", () => {
  it("builds a success envelope with HTTP 200 by default", async () => {
    const response = successResponse({ value: 42 });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    await expect(response.json()).resolves.toEqual({
      success: true,
      data: { value: 42 },
      error: null,
    });
  });

  it("accepts a custom status and headers for success responses", async () => {
    const response = successResponse(
      { accepted: true },
      { status: 202, headers: { "x-request-id": "req-1" } },
    );

    expect(response.status).toBe(202);
    expect(response.headers.get("x-request-id")).toBe("req-1");
  });

  it("builds an error envelope with the provided status and code", async () => {
    const response = errorResponse(404, "NOT_FOUND", "Route not found");

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      success: false,
      data: null,
      error: { code: "NOT_FOUND", message: "Route not found" },
    });
  });

  it("keeps the envelope consistent for empty error data", async () => {
    const response = errorResponse(500, "INTERNAL_ERROR", "Unexpected error");

    await expect(response.json()).resolves.toEqual({
      success: false,
      data: null,
      error: { code: "INTERNAL_ERROR", message: "Unexpected error" },
    });
  });
});
