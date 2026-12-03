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

function inferenceRequest(model: string): Request {
  return new Request("https://gateway.example/v1/chat/completions", {
    method: "POST",
    headers: {
      ...authorization,
      "content-type": "application/json",
      "x-opencode-session": "session-1",
    },
    body: JSON.stringify({ model, messages: [] }),
  });
}

describe("CORS", () => {
  it("answers preflight requests without authentication", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/v1/chat/completions", {
        method: "OPTIONS",
        headers: {
          origin: "https://ide.example",
          "access-control-request-method": "POST",
        },
      }),
      configuredEnv,
    );

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("access-control-allow-methods")).toContain("POST");
    expect(response.headers.get("access-control-allow-headers")).toContain(
      "authorization",
    );
    expect(response.headers.get("access-control-allow-headers")).toContain(
      "x-api-key",
    );
  });

  it("echoes configured origins and keeps wildcard disabled", async () => {
    const env = {
      ...configuredEnv,
      CORS_ALLOWED_ORIGINS: "https://ide.example",
    };

    const response = await worker.fetch(
      new Request("https://gateway.example/health", {
        headers: { origin: "https://ide.example" },
      }),
      env,
    );

    expect(response.headers.get("access-control-allow-origin")).toBe(
      "https://ide.example",
    );
    expect(response.headers.get("vary")).toContain("Origin");
  });

  it("omits CORS headers for origins outside the allowlist", async () => {
    const env = {
      ...configuredEnv,
      CORS_ALLOWED_ORIGINS: "https://ide.example",
    };

    const response = await worker.fetch(
      new Request("https://gateway.example/health", {
        headers: { origin: "https://evil.example" },
      }),
      env,
    );

    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("adds CORS headers to actual responses", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/health", {
        headers: { origin: "https://ide.example" },
      }),
      configuredEnv,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
  });
});

describe("OpenAPI contract", () => {
  it("serves the document publicly", async () => {
    const response = await worker.fetch(
      new Request("https://gateway.example/openapi.json"),
      configuredEnv,
    );

    expect(response.status).toBe(200);
    const document = (await response.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };

    expect(document.openapi).toBe("3.1.0");
    expect(document.paths).toHaveProperty("/health");
    expect(document.paths).toHaveProperty("/v1/chat/completions");
    expect(document.paths).toHaveProperty(
      "/v1beta/models/{model}:generateContent",
    );
  });
});

describe("model allowlist", () => {
  it("rejects a model outside ALLOWED_MODELS without calling the provider", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const response = await worker.fetch(inferenceRequest("blocked-model"), {
      ...configuredEnv,
      ALLOWED_MODELS: "allowed-model",
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      error: { code: "MODEL_NOT_ALLOWED" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards a model included in ALLOWED_MODELS", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ id: "completion-1" }), {
          headers: { "content-type": "application/json" },
        }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const response = await worker.fetch(inferenceRequest("allowed-model"), {
      ...configuredEnv,
      ALLOWED_MODELS: "allowed-model",
    });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a Gemini model outside ALLOWED_MODELS", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const response = await worker.fetch(
      new Request(
        "https://gateway.example/v1beta/models/blocked-model:generateContent",
        {
          method: "POST",
          headers: {
            ...authorization,
            "content-type": "application/json",
            "x-opencode-session": "session-gemini",
          },
          body: JSON.stringify({ contents: [] }),
        },
      ),
      { ...configuredEnv, ALLOWED_MODELS: "allowed-model" },
    );

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("filters the provider catalog by ALLOWED_MODELS", async () => {
    globalThis.fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            object: "list",
            data: [
              { id: "model-a", owned_by: "provider" },
              { id: "model-b", owned_by: "provider" },
            ],
          }),
          { headers: { "content-type": "application/json" } },
        ),
    ) as unknown as typeof fetch;

    const response = await worker.fetch(
      new Request("https://gateway.example/v1/models", {
        headers: authorization,
      }),
      { ...configuredEnv, ALLOWED_MODELS: "model-b" },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      object: "list",
      data: [{ id: "model-b", owned_by: "provider" }],
    });
  });
});
