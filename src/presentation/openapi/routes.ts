import { createRoute, z } from '@hono/zod-openapi';
import { AnthropicHeader, errorContent, PassthroughBody, SessionHeader } from './schemas';

function inferenceRoute(
  path: string,
  operationId: string,
  summary: string,
  extraHeaders: Record<string, z.ZodTypeAny> = {},
) {
  return createRoute({
    method: 'post',
    path,
    operationId,
    summary,
    request: {
      headers: z.object({ ...SessionHeader.shape, ...extraHeaders }),
      body: {
        content: { 'application/json': { schema: PassthroughBody } },
      },
    },
    responses: {
      200: {
        description: 'Resposta do provedor',
        content: { 'application/json': { schema: z.object({}).catchall(z.any()) } },
      },
      400: errorContent('Requisição inválida'),
      401: errorContent('Unauthorized'),
      503: errorContent('Unavailable'),
    },
    security: [{ bearerAuth: [] }, { apiKeyAuth: [] }, { googleApiKeyAuth: [] }],
  });
}

export const chatCompletionsRoute = inferenceRoute(
  '/v1/chat/completions',
  'createChatCompletion',
  'OpenAI Chat Completions',
);

export const responsesRoute = inferenceRoute('/v1/responses', 'createResponse', 'OpenAI Responses');

export const messagesRoute = inferenceRoute(
  '/v1/messages',
  'createMessage',
  'Anthropic Messages',
  AnthropicHeader.shape,
);

export const embeddingsRoute = inferenceRoute(
  '/v1/embeddings',
  'createEmbedding',
  'OpenAI Embeddings',
);
export const decisionsRoute = inferenceRoute('/v1/decisions', 'createDecision', 'OpenAI Decisions');
export const systemOneRoute = inferenceRoute('/v1/systemone', 'createSystemOne', 'System One');

function geminiRoute(action: 'generateContent' | 'streamGenerateContent', operationId: string) {
  return createRoute({
    method: 'post',
    path: `/v1beta/models/{model}:${action}`,
    operationId,
    summary: `Gemini ${action}`,
    request: {
      params: z.object({
        model: z
          .string()
          .openapi({ param: { name: 'model', in: 'path' }, example: 'gemini-2.0-flash' }),
      }),
      headers: z.object({ ...SessionHeader.shape }),
      body: { content: { 'application/json': { schema: PassthroughBody } } },
    },
    responses: {
      200: {
        description: 'Resposta do provedor',
        content: { 'application/json': { schema: z.object({}).catchall(z.any()) } },
      },
      401: errorContent('Unauthorized'),
      503: errorContent('Unavailable'),
    },
    security: [{ bearerAuth: [] }, { apiKeyAuth: [] }, { googleApiKeyAuth: [] }],
  });
}

export const generateContentRoute = geminiRoute('generateContent', 'generateGeminiContent');
export const streamGenerateContentRoute = geminiRoute(
  'streamGenerateContent',
  'streamGeminiContent',
);

export const healthRoute = createRoute({
  method: 'get',
  path: '/health',
  operationId: 'getHealth',
  summary: 'Verifica se o Worker está em execução',
  responses: {
    200: {
      description: 'Worker operacional.',
      content: {
        'application/json': { schema: z.object({}).catchall(z.any()) },
      },
    },
  },
});

export const modelsRoute = createRoute({
  method: 'get',
  path: '/v1/models',
  operationId: 'listModels',
  summary: 'Lista o catálogo de modelos disponíveis',
  responses: {
    200: {
      description: 'Catálogo do provedor.',
      content: { 'application/json': { schema: z.object({}).catchall(z.any()) } },
    },
    401: errorContent('Unauthorized'),
    503: errorContent('Unavailable'),
  },
  security: [{ bearerAuth: [] }, { apiKeyAuth: [] }, { googleApiKeyAuth: [] }],
});

export const readinessRoute = createRoute({
  method: 'get',
  path: '/ready',
  operationId: 'getReadiness',
  summary: 'Readiness com ping no upstream',
  responses: {
    200: { description: 'Gateway pronto.' },
    401: errorContent('Unauthorized'),
    503: errorContent('Unavailable'),
  },
  security: [{ bearerAuth: [] }, { apiKeyAuth: [] }, { googleApiKeyAuth: [] }],
});
