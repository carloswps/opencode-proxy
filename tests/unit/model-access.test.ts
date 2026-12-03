import { describe, expect, it } from "vitest";
import { isModelAllowed } from "../../src/domain/models/model-access";
import {
  parseCommaSeparatedList,
  readRuntimeConfig,
} from "../../src/infrastructure/configuration/runtime-config";

describe("model access", () => {
  it("allows every model when the allowlist is empty", () => {
    expect(isModelAllowed([], "any-model")).toBe(true);
  });

  it("allows only listed models when the allowlist is configured", () => {
    const allowlist = ["model-a", "model-b"];

    expect(isModelAllowed(allowlist, "model-a")).toBe(true);
    expect(isModelAllowed(allowlist, "model-c")).toBe(false);
  });

  it("compares model IDs exactly", () => {
    expect(isModelAllowed(["model-a"], "Model-A")).toBe(false);
  });
});

describe("runtime configuration", () => {
  it("parses, trims and deduplicates comma-separated values", () => {
    expect(parseCommaSeparatedList(" model-a, model-b ,, model-a ")).toEqual([
      "model-a",
      "model-b",
    ]);
  });

  it("returns an empty list for missing values", () => {
    expect(parseCommaSeparatedList(undefined)).toEqual([]);
    expect(parseCommaSeparatedList("")).toEqual([]);
  });

  it("reads both optional lists from the environment", () => {
    expect(
      readRuntimeConfig({
        ALLOWED_MODELS: "model-a",
        CORS_ALLOWED_ORIGINS: "https://ide.example",
      }),
    ).toEqual({
      allowedModels: ["model-a"],
      corsAllowedOrigins: ["https://ide.example"],
    });
  });
});
