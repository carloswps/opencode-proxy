import { describe, expect, it } from "vitest";
import worker from "../../src";

const env = {};

describe("Worker", () => {
  it("initializes and responds to GET /health with a successful JSON response", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/health"),
      env,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    await expect(response.json()).resolves.toEqual({
      success: true,
      data: { status: "ok" },
      error: null,
    });
  });

  it("returns a consistent 404 response for unknown routes", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/unknown"),
      env,
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      success: false,
      data: null,
      error: {
        code: "NOT_FOUND",
        message: "Route not found",
      },
    });
  });

  it("does not serve the health route for other HTTP methods", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/health", { method: "POST" }),
      env,
    );

    expect(response.status).toBe(404);
  });
});
