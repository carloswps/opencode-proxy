const ERROR_ENVELOPE_SCHEMA = {
  type: 'object',
  required: ['success', 'data', 'error'],
  properties: {
    success: { type: 'boolean', const: false },
    data: { type: 'null' },
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string' },
        message: { type: 'string' },
      },
    },
  },
} as const;

const JSON_BODY = {
  required: true,
  content: {
    'application/json': {
      schema: { type: 'object', additionalProperties: true },
    },
  },
} as const;

const PROTECTED_POST_RESPONSES = {
  200: {
    description: 'Resposta do provedor, possivelmente em streaming.',
    content: {
      'application/json': { schema: { type: 'object' } },
      'text/event-stream': { schema: { type: 'string' } },
    },
  },
  400: { $ref: '#/components/responses/BadRequest' },
  401: { $ref: '#/components/responses/Unauthorized' },
  403: { $ref: '#/components/responses/Forbidden' },
  404: { $ref: '#/components/responses/NotFound' },
  502: { $ref: '#/components/responses/BadGateway' },
  503: { $ref: '#/components/responses/Unavailable' },
} as const;

const INFERENCE_PATHS = {
  '/v1/chat/completions': {
    post: {
      summary: 'OpenAI Chat Completions',
      operationId: 'createChatCompletion',
      parameters: [{ $ref: '#/components/parameters/SessionId' }],
      requestBody: JSON_BODY,
      responses: PROTECTED_POST_RESPONSES,
    },
  },
  '/v1/responses': {
    post: {
      summary: 'OpenAI Responses',
      operationId: 'createResponse',
      parameters: [{ $ref: '#/components/parameters/SessionId' }],
      requestBody: JSON_BODY,
      responses: PROTECTED_POST_RESPONSES,
    },
  },
  '/v1/messages': {
    post: {
      summary: 'Anthropic Messages',
      operationId: 'createMessage',
      parameters: [
        { $ref: '#/components/parameters/SessionId' },
        { $ref: '#/components/parameters/AnthropicVersion' },
      ],
      requestBody: JSON_BODY,
      responses: PROTECTED_POST_RESPONSES,
    },
  },
  '/v1/embeddings': {
    post: {
      summary: 'OpenAI Embeddings',
      operationId: 'createEmbedding',
      parameters: [{ $ref: '#/components/parameters/SessionId' }],
      requestBody: JSON_BODY,
      responses: PROTECTED_POST_RESPONSES,
    },
  },
  '/v1/decisions': {
    post: {
      summary: 'OpenAI Decisions',
      operationId: 'createDecision',
      parameters: [{ $ref: '#/components/parameters/SessionId' }],
      requestBody: JSON_BODY,
      responses: PROTECTED_POST_RESPONSES,
    },
  },
  '/v1/systemone': {
    post: {
      summary: 'System One',
      operationId: 'createSystemOne',
      parameters: [{ $ref: '#/components/parameters/SessionId' }],
      requestBody: JSON_BODY,
      responses: PROTECTED_POST_RESPONSES,
    },
  },
  '/docs': {
    get: {
      summary: 'Documentação Scalar',
      operationId: 'getDocs',
      security: [],
      responses: {
        200: { description: 'Página HTML do Scalar API Reference.' },
      },
    },
  },
  '/ready': {
    get: {
      summary: 'Readiness com ping no upstream',
      operationId: 'getReadiness',
      responses: {
        200: { description: 'Gateway pronto.' },
        401: { $ref: '#/components/responses/Unauthorized' },
        503: { $ref: '#/components/responses/Unavailable' },
      },
    },
  },
} as const;

const GEMINI_OPERATION = {
  parameters: [
    { $ref: '#/components/parameters/Model' },
    { $ref: '#/components/parameters/SessionId' },
    { $ref: '#/components/parameters/Alt' },
  ],
  requestBody: JSON_BODY,
  responses: PROTECTED_POST_RESPONSES,
} as const;

export const OPENAPI_DOCUMENT = {
  openapi: '3.1.0',
  info: {
    title: 'OpenCode Go Gateway',
    version: '1.0.0',
    description:
      'Gateway pessoal em Cloudflare Workers para os modelos da assinatura OpenCode Go. Rotas protegidas aceitam Authorization: Bearer, x-api-key ou x-goog-api-key com o PROXY_API_KEY.',
  },
  servers: [{ url: '/' }],
  security: [{ bearerAuth: [] }, { apiKeyAuth: [] }, { googleApiKeyAuth: [] }],
  paths: {
    '/health': {
      get: {
        summary: 'Verifica se o Worker está em execução',
        operationId: 'getHealth',
        security: [],
        responses: {
          200: {
            description: 'Worker operacional.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'data', 'error'],
                  properties: {
                    success: { type: 'boolean', const: true },
                    data: {
                      type: 'object',
                      required: ['status'],
                      properties: { status: { type: 'string', const: 'ok' } },
                    },
                    error: { type: 'null' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/openapi.json': {
      get: {
        summary: 'Documento OpenAPI deste gateway',
        operationId: 'getOpenApiDocument',
        security: [],
        responses: { 200: { description: 'Documento OpenAPI 3.1.' } },
      },
    },
    '/v1/models': {
      get: {
        summary: 'Lista o catálogo de modelos disponíveis',
        operationId: 'listModels',
        responses: {
          200: {
            description: 'Catálogo do provedor, filtrado por ALLOWED_MODELS quando configurado.',
            content: {
              'application/json': { schema: { type: 'object' } },
            },
          },
          401: { $ref: '#/components/responses/Unauthorized' },
          502: { $ref: '#/components/responses/BadGateway' },
          503: { $ref: '#/components/responses/Unavailable' },
        },
      },
    },
    ...INFERENCE_PATHS,
    '/v1beta/models/{model}:generateContent': {
      post: {
        ...GEMINI_OPERATION,
        summary: 'Gemini generateContent',
        operationId: 'generateGeminiContent',
      },
    },
    '/v1beta/models/{model}:streamGenerateContent': {
      post: {
        ...GEMINI_OPERATION,
        summary: 'Gemini streamGenerateContent',
        operationId: 'streamGeminiContent',
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer' },
      apiKeyAuth: { type: 'apiKey', in: 'header', name: 'x-api-key' },
      googleApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'x-goog-api-key',
      },
    },
    parameters: {
      SessionId: {
        name: 'x-opencode-session',
        in: 'header',
        required: false,
        description:
          'Identificador estável da conversa. Quando ausente, o gateway deriva um valor estável por cliente.',
        schema: { type: 'string' },
      },
      AnthropicVersion: {
        name: 'anthropic-version',
        in: 'header',
        required: false,
        schema: { type: 'string' },
      },
      Model: {
        name: 'model',
        in: 'path',
        required: true,
        schema: { type: 'string' },
      },
      Alt: {
        name: 'alt',
        in: 'query',
        required: false,
        description: 'Use sse para respostas em streaming.',
        schema: { type: 'string', enum: ['sse'] },
      },
    },
    responses: {
      BadRequest: {
        description: 'Requisição inválida ou sessão ausente.',
        content: { 'application/json': { schema: ERROR_ENVELOPE_SCHEMA } },
      },
      Unauthorized: {
        description: 'Credencial ausente ou inválida (Bearer, x-api-key ou x-goog-api-key).',
        content: { 'application/json': { schema: ERROR_ENVELOPE_SCHEMA } },
      },
      Forbidden: {
        description: 'Modelo bloqueado por ALLOWED_MODELS.',
        content: { 'application/json': { schema: ERROR_ENVELOPE_SCHEMA } },
      },
      NotFound: {
        description: 'Rota não encontrada.',
        content: { 'application/json': { schema: ERROR_ENVELOPE_SCHEMA } },
      },
      BadGateway: {
        description: 'Falha ao contatar o OpenCode Go.',
        content: { 'application/json': { schema: ERROR_ENVELOPE_SCHEMA } },
      },
      Unavailable: {
        description: 'Credencial do gateway ou do provedor não configurada.',
        content: { 'application/json': { schema: ERROR_ENVELOPE_SCHEMA } },
      },
    },
  },
} as const;

export function handleOpenApi(): Response {
  return Response.json(OPENAPI_DOCUMENT, {
    headers: { 'cache-control': 'public, max-age=3600' },
  });
}
