import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../src";

const configuredEnv = {
  PROXY_API_KEY: "integration-proxy-key",
  OPENCODE_API_KEY: "integration-opencode-key",
};

const authorization = { authorization: "Bearer integration-proxy-key" };
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

describe("HTTP contract", () => {
  it("serves GET /health publicly with the standard success envelope", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/health"),
      configuredEnv,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    await expect(readJson(response)).resolves.toEqual({
      success: true,
      data: { status: "ok" },
      error: null,
    });
  });

  it("returns 404 with the standard error envelope for unknown routes", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/does-not-exist", {
        headers: authorization,
      }),
      configuredEnv,
    );

    expect(response.status).toBe(404);
    await expect(readJson(response)).resolves.toEqual({
      success: false,
      data: null,
      error: { code: "NOT_FOUND", message: "Route not found" },
    });
  });

  it("returns 401 with the standard error envelope when authorization is missing", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/v1/models"),
      configuredEnv,
    );

    expect(response.status).toBe(401);
    await expect(readJson(response)).resolves.toMatchObject({
      success: false,
      data: null,
      error: { code: "UNAUTHORIZED" },
    });
  });

  it("fails closed with 503 when PROXY_API_KEY is not configured", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/v1/models", {
        headers: authorization,
      }),
      { OPENCODE_API_KEY: configuredEnv.OPENCODE_API_KEY },
    );

    expect(response.status).toBe(503);
    await expect(readJson(response)).resolves.toMatchObject({
      success: false,
      data: null,
      error: { code: "AUTHENTICATION_NOT_CONFIGURED" },
    });
  });

  it("synthesizes x-opencode-session for clients that omit it", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Response(JSON.stringify({ choices: [] }), {
          headers: { "content-type": "application/json" },
        }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const response = await worker.fetch(
      new Request("https://gateway.example/v1/chat/completions", {
        method: "POST",
        headers: {
          ...authorization,
          "content-type": "application/json",
          "user-agent": "ide-client/1.0",
        },
        body: JSON.stringify({ model: "model-a", messages: [] }),
      }),
      configuredEnv,
    );

    expect(response.status).toBe(200);
    const headers = new Headers(fetchMock.mock.calls[0]![1]?.headers);
    expect(headers.get("x-opencode-session")).toMatch(/^gw_[a-f0-9]{32}$/);
  });

  it.each([
    ["x-api-key", { "x-api-key": "integration-proxy-key" }],
    ["x-goog-api-key", { "x-goog-api-key": "integration-proxy-key" }],
  ])("accepts %s authentication", async (_name, headers) => {
    const response = await worker.fetch(
      new Request("https://gateway.example/private", { headers }),
      configuredEnv,
    );

    expect(response.status).toBe(404);
    await expect(readJson(response)).resolves.toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });

  it("returns 404 for a valid path used with an unsupported method", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/v1/chat/completions", {
        headers: authorization,
      }),
      configuredEnv,
    );

    expect(response.status).toBe(404);
    await expect(readJson(response)).resolves.toMatchObject({
      success: false,
      error: { code: "NOT_FOUND" },
    });
  });
});
