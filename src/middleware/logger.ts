import { Context, Next } from 'hono';

/**
 * Request/Response logging middleware
 */
export function logger() {
    return async (c: Context, next: Next) => {
        const start = Date.now();
        const requestId = crypto.randomUUID();

        // Log incoming request
        console.log(JSON.stringify({
            type: 'request',
            requestId,
            method: c.req.method,
            path: c.req.path,
            userAgent: c.req.header('user-agent'),
            timestamp: new Date().toISOString(),
        }));

        // Store request ID in context for use in other middleware/handlers
        c.set('requestId', requestId);

        await next();

        // Log response
        const duration = Date.now() - start;
        console.log(JSON.stringify({
            type: 'response',
            requestId,
            status: c.res.status,
            duration: `${duration}ms`,
            timestamp: new Date().toISOString(),
        }));
    };
}
