import type { Env } from "./env";

export interface RuntimeConfig {
  allowedModels: readonly string[];
  corsAllowedOrigins: readonly string[];
}

export function parseCommaSeparatedList(
  value: string | undefined,
): readonly string[] {
  if (!value) return [];

  return [
    ...new Set(
      value
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    ),
  ];
}

export function readRuntimeConfig(env: Env): RuntimeConfig {
  return {
    allowedModels: parseCommaSeparatedList(env.ALLOWED_MODELS),
    corsAllowedOrigins: parseCommaSeparatedList(env.CORS_ALLOWED_ORIGINS),
  };
}
