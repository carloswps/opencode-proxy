import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../src";

const env = {
  PROXY_API_KEY: "test-proxy-key",
  OPENCODE_API_KEY: "test-opencode-key",
};

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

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

  it("fetches the live Go model catalog and keeps provider credentials private", async () => {
    const upstreamResponse = new Response(JSON.stringify({ data: [{ id: "model-a" }] }), {
      headers: { "content-type": "application/json" },
    });
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => upstreamResponse);
    globalThis.fetch = fetchMock;

    const response = await worker.fetch(
      new Request("https://gateway.example/v1/models", {
        headers: { authorization: "Bearer test-proxy-key" },
      }),
      env,
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: [{ id: "model-a" }] });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("https://opencode.ai/inference/go/v1/models");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer test-opencode-key");
  });

  it("requires a Go session ID for OpenAI chat completion requests", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/v1/chat/completions", {
        method: "POST",
        headers: {
          authorization: "Bearer test-proxy-key",
          "content-type": "application/json",
        },
        body: JSON.stringify({ model: "model-a", messages: [] }),
      }),
      env,
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "SESSION_ID_REQUIRED" },
    });
  });

  it("forwards OpenAI chat completion payloads and x-opencode-session", async () => {
    const upstreamResponse = new Response("data: [DONE]\\n\\n", {
      headers: { "content-type": "text/event-stream" },
    });
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => upstreamResponse);
    globalThis.fetch = fetchMock;
    const payload = JSON.stringify({ model: "model-a", messages: [{ role: "user", content: "hi" }] });

    const response = await worker.fetch(
      new Request("https://gateway.example/v1/chat/completions", {
        method: "POST",
        headers: {
          authorization: "Bearer test-proxy-key",
          "content-type": "application/json",
          "x-opencode-session": "session-123",
        },
        body: payload,
      }),
      env,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/event-stream");
    expect(await response.text()).toContain("[DONE]");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("https://opencode.ai/inference/go/openai/v1/chat/completions");
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe("Bearer test-opencode-key");
    expect(headers.get("x-opencode-session")).toBe("session-123");
    expect(headers.get("user-agent")).toBe("opencode-local-proxy/0.1.0");
    expect(await new Response(init?.body).text()).toBe(payload);
  });

  it("forwards OpenAI Responses requests to the Go Responses API", async () => {
    const upstreamResponse = new Response(JSON.stringify({ id: "resp_123", output: [] }), {
      headers: { "content-type": "application/json" },
    });
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => upstreamResponse);
    globalThis.fetch = fetchMock;
    const payload = JSON.stringify({ model: "model-a", input: "hi" });

    const response = await worker.fetch(
      new Request("https://gateway.example/v1/responses", {
        method: "POST",
        headers: {
          authorization: "Bearer test-proxy-key",
          "content-type": "application/json",
          "x-opencode-session": "session-responses-1",
        },
        body: payload,
      }),
      env,
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ id: "resp_123", output: [] });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("https://opencode.ai/inference/go/openai/v1/responses");
    expect(new Headers(init?.headers).get("x-opencode-session")).toBe("session-responses-1");
    expect(await new Response(init?.body).text()).toBe(payload);
  });

  it("does not leak upstream error details when OpenCode Go is unreachable", async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new Error("sensitive upstream detail");
    });

    const response = await worker.fetch(
      new Request("https://gateway.example/v1/models", {
        headers: { authorization: "Bearer test-proxy-key" },
      }),
      env,
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "UPSTREAM_ERROR", message: "OpenCode Go request failed" },
    });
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
