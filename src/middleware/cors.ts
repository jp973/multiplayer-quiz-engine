import { cors as honoCors } from 'hono/cors';

/**
 * CORS middleware configuration
 */
export function cors() {
    return honoCors({
        origin: '*', // Allow all origins - restrict in production
        allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
        allowHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
        exposeHeaders: ['Content-Length', 'X-Request-Id'],
        maxAge: 600, // Cache preflight for 10 minutes
        credentials: true,
    });
}
