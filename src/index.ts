import type { Env } from "./infrastructure/configuration/env";
import { routeRequest } from "./presentation/routes/router";

const worker = {
  fetch(request: Request, env: Env): Promise<Response> {
    return routeRequest(request, env);
  },
} satisfies ExportedHandler<Env>;

export default worker;
