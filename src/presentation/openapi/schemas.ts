import { z } from '@hono/zod-openapi';

export const ErrorEnvelope = z
  .object({
    success: z.literal(false),
    data: z.null(),
    error: z.object({ code: z.string(), message: z.string() }),
  })
  .openapi('ErrorEnvelope');

export const PassthroughBody = z
  .object({})
  .catchall(z.any())
  .openapi({ example: { model: 'gpt-5', message: [] } });

export const SessionHeader = z.object({
  'x-opencode-session': z
    .string()
    .optional()
    .openapi({
      param: { name: 'x-opencode-session', in: 'header', required: false },
      example: 'sess_123',
    }),
});

export const AnthropicHeader = z.object({
  'anthropic-version': z
    .string()
    .optional()
    .openapi({
      param: { name: 'anthropic-version', in: 'header', required: false },
      example: '2023-06-01',
    }),
});

export const errorContent = (description: string) => ({
  description,
  content: {
    'application/json': { schema: ErrorEnvelope },
  },
});
