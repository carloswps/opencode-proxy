import { describe, expect, it } from "vitest";
import worker from "../../src";

const env = { PROXY_API_KEY: "test-proxy-key" };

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
      new Request("https://gateway.example/unknown", {
        headers: { authorization: "Bearer test-proxy-key" },
      }),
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

  it("keeps health public while protecting other paths", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/private"),
      env,
    );

    expect(response.status).toBe(401);
  });

  it("rejects requests without a Bearer token", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/private"),
      env,
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      error: { code: "UNAUTHORIZED" },
    });
  });

  it("rejects an invalid Bearer token", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/private", {
        headers: { authorization: "Bearer incorrect-key" },
      }),
      env,
    );

    expect(response.status).toBe(401);
  });

  it("returns 404 for an unknown route when authenticated", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/unknown", {
        headers: { authorization: "Bearer test-proxy-key" },
      }),
      env,
    );

    expect(response.status).toBe(404);
  });

  it("fails closed when the proxy key is not configured", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/private"),
      {},
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      error: { code: "AUTHENTICATION_NOT_CONFIGURED" },
    });
  });
});
