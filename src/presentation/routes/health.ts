export function handleHealth(): Response {
  return Response.json({
    success: true,
    data: { status: "ok" },
    error: null,
  });
}
