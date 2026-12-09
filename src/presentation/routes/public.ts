import { Scalar } from '@scalar/hono-api-reference';
import { Hono } from 'hono';
import { Env } from '../../infrastructure/configuration/env';
import { handleHealth } from './health';
import { handleOpenApi } from './openapi';

export const publicApp = new Hono<{ Bindings: Env }>();

publicApp.get('/health', () => handleHealth());
publicApp.get('/openapi.json', () => handleOpenApi());
publicApp.get(
  '/docs',
  Scalar({
    spec: { url: '/openapi.json' },
  }),
);
