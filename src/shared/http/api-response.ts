export interface ApiErrorBody {
  code: string;
  message: string;
}

export interface ApiResponseBody<T> {
  success: boolean;
  data: T | null;
  error: ApiErrorBody | null;
}

export interface ApiResponseInit {
  status?: number;
  headers?: HeadersInit;
}

export function successResponse<T>(
  data: T,
  init?: ApiResponseInit,
): Response {
  return Response.json(
    {
      success: true,
      data,
      error: null,
    } satisfies ApiResponseBody<T>,
    {
      status: init?.status ?? 200,
      headers: init?.headers,
    },
  );
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
  headers?: HeadersInit,
): Response {
  return Response.json(
    {
      success: false,
      data: null,
      error: { code, message },
    } satisfies ApiResponseBody<never>,
    {
      status,
      headers,
    },
  );
}
