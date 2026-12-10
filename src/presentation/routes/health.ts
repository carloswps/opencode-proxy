import { checkReadiness } from '../../application/services/readiness-service';
import { Env } from '../../infrastructure/configuration/env';
import { GATEWAY_VERSION } from '../../shared/gateway_version';
import { errorResponse, successResponse } from '../../shared/http/api-response';

export const handleHealth = (): Response => {
  return successResponse({
    status: 'ok',
    version: GATEWAY_VERSION,
    timeStamp: new Date().toISOString(),
  });
};

export const handleReadiness = async (env: Env): Promise<Response> => {
  const result = await checkReadiness(env);

  const data = {
    status: result.ready ? 'ok' : 'degraded',
    version: GATEWAY_VERSION,
    timestamp: new Date().toISOString(),
    checks: {
      configuration: {
        configured: result.missing.length === 0,
        missing: result.missing,
      },
      upstream: result.upstream,
    },
  };
  if (!result.ready) {
    const code = result.missing.length > 0 ? 'PROVIDER_NOT_CONFIGURED' : 'UPSTREAM_UNREACHABLE';
    return errorResponse(503, code, 'Gateway is not ready', {
      'cache-control': 'no-store',
    });
  }

  return successResponse(data, { headers: { 'cache-control': 'no-store' } });
};
