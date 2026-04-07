/**
 * Cloudflare Workers entry point
 * This is the main fetch handler for the Worker
 */

import app from './app';
import { Env } from './utils/customTypes';
import { initializeSeed } from './seed/v1';

export { QuizRoom } from './durable/QuizRoom';

export default {
    /**
     * Fetch handler - called for every HTTP request
     * @param request - Incoming HTTP request
     * @param env - Environment bindings (D1, R2, variables)
     * @param ctx - Execution context
     */
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
        // Run seed logic (idempotent)
        ctx.waitUntil(initializeSeed(env));

        return app.fetch(request, env, ctx);
    },
};
