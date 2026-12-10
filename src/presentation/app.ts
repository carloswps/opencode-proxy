import { Hono } from 'hono';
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
import { handleReadiness } from './routes/health';
import { publicApp } from './routes/public';

export const app = new Hono<{ Bindings: Env }>();

app.use(corsMiddleware);
app.route('/', publicApp);
app.use(authMiddleware);

app.get('/v1/models', (c) => fetchGoModels(c.env));
app.post('/v1/chat/completions', (c) => createGoChatCompletion(c.req.raw, c.env));
app.post('/v1/responses', (c) => createGoResponse(c.req.raw, c.env));
app.post('/v1/messages', (c) => createGoMessage(c.req.raw, c.env));
app.post('/v1/embeddings', (c) => createGoEmbedding(c.req.raw, c.env));
app.post('/v1/decisions', (c) => createGoDecision(c.req.raw, c.env));
app.post('/v1/systemone', (c) => createGoSystemOne(c.req.raw, c.env));
app.get('/ready', (c) => handleReadiness(c.env));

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

app.notFound((c) => errorResponse(404, 'NOT_FOUND', 'Route not found'));
