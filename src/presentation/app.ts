import { OpenAPIHono } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';
import {
  createGoChatCompletion,
  createGoDecision,
  createGoEmbedding,
  createGoGeminiRequest,
  createGoMessage,
  createGoResponse,
  createGoSystemOne,
  fetchGoModels,
} from '../application/services/opencode-go-service';
import { Env } from '../infrastructure/configuration/env';
import { errorResponse } from '../shared/http/api-response';
import { authMiddleware } from './middlewares/hono-auth';
import { corsMiddleware } from './middlewares/hono-cors';
import {
  chatCompletionsRoute,
  decisionsRoute,
  embeddingsRoute,
  generateContentRoute,
  healthRoute,
  messagesRoute,
  modelsRoute,
  readinessRoute,
  responsesRoute,
  streamGenerateContentRoute,
  systemOneRoute,
} from './openapi/routes';
import { handleHealth, handleReadiness } from './routes/health';

export const app = new OpenAPIHono<{ Bindings: Env }>();

app.openAPIRegistry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
});
app.openAPIRegistry.registerComponent('securitySchemes', 'apiKeyAuth', {
  type: 'apiKey',
  in: 'header',
  name: 'x-api-key',
});
app.openAPIRegistry.registerComponent('securitySchemes', 'googleApiKeyAuth', {
  type: 'apiKey',
  in: 'header',
  name: 'x-goog-api-key',
});

app.use(corsMiddleware);

app.openAPIRegistry.registerPath(healthRoute);
app.get('/health', () => handleHealth());

app.doc('/openapi.json', {
  openapi: '3.1.0',
  info: { title: 'OpenCode Go Gateway', version: '1.0.0' },
});
app.get('/docs', Scalar({ spec: { url: '/openapi.json' } }));

app.use(authMiddleware);

app.openAPIRegistry.registerPath(chatCompletionsRoute);
app.openAPIRegistry.registerPath(responsesRoute);
app.openAPIRegistry.registerPath(messagesRoute);
app.openAPIRegistry.registerPath(embeddingsRoute);
app.openAPIRegistry.registerPath(decisionsRoute);
app.openAPIRegistry.registerPath(systemOneRoute);
app.openAPIRegistry.registerPath(generateContentRoute);
app.openAPIRegistry.registerPath(streamGenerateContentRoute);
app.openAPIRegistry.registerPath(modelsRoute);
app.openAPIRegistry.registerPath(readinessRoute);

app.post('/v1/chat/completions', (c) => createGoChatCompletion(c.req.raw, c.env));
app.post('/v1/responses', (c) => createGoResponse(c.req.raw, c.env));
app.post('/v1/messages', (c) => createGoMessage(c.req.raw, c.env));
app.post('/v1/embeddings', (c) => createGoEmbedding(c.req.raw, c.env));
app.post('/v1/decisions', (c) => createGoDecision(c.req.raw, c.env));
app.post('/v1/systemone', (c) => createGoSystemOne(c.req.raw, c.env));

app.post('/v1beta/models/:model::action', (c) => {
  const model = c.req.param('model');
  const action = c.req.param('action');
  if (!model) {
    return errorResponse(404, 'NOT_FOUND', 'Route not found');
  }
  if (action !== 'generateContent' && action !== 'streamGenerateContent') {
    return errorResponse(404, 'NOT_FOUND', 'Route not found');
  }
  return createGoGeminiRequest(c.req.raw, c.env, decodeURIComponent(model), action);
});

app.get('/v1/models', (c) => fetchGoModels(c.env));
app.get('/ready', (c) => handleReadiness(c.env));

app.notFound((c) => errorResponse(404, 'NOT_FOUND', 'Route not found'));
