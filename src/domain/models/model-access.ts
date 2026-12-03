export function isModelAllowed(
  allowedModels: readonly string[],
  model: string,
): boolean {
  return allowedModels.length === 0 || allowedModels.includes(model);
}
