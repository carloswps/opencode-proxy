import type { Env } from "./infrastructure/configuration/env";
import { routeRequest } from "./presentation/routes/router";

const worker = {
  fetch(request: Request, _env: Env): Response {
    return routeRequest(request);
  },
} satisfies ExportedHandler<Env>;

export default worker;
