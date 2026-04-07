import { Hono } from 'hono';
import { Env } from './utils/customTypes';
import { cors } from './middleware/cors';
import { logger } from './middleware/logger';
import { errorHandler } from './middleware/errorHandler';
import { rateLimit } from './middleware/rateLimit';
import routes from './routes';
import { swaggerUI } from '@hono/swagger-ui';
import { openApiSpec } from './docs/openapi';

/**
 * Main Hono application instance
 */
const app = new Hono<{ Bindings: Env }>();

/**
 * Global middleware stack
 */
app.use('*', cors());
app.use('*', logger());
app.use('*', rateLimit(100, 60000)); // 100 requests per minute

/**
 * Root endpoint
 */
app.get('/', (c) => {
    return c.json({
        isSuccess: true,
        status: 200,
        message: 'Welcome to Cloudflare Workers CRUD API',
        data: {
            version: '1.0.0',
            documentation: '/swagger',
            openapi: '/api/openapi.json',
        },
    });
});

/**
 * API routes
 */
app.route('/api/v1', routes);

/**
 * Swagger UI documentation
 */
app.get('/swagger', swaggerUI({ url: '/api/openapi.json' }));

/**
 * OpenAPI specification JSON endpoint
 */
app.get('/api/openapi.json', (c) => {
    return c.json(openApiSpec);
});

/**
 * 404 handler for undefined routes
 */
app.notFound((c) => {
    return c.json(
        {
            isSuccess: false,
            status: 404,
            message: 'Route not found',
            toastMessage: 'The requested endpoint does not exist',
        },
        404
    );
});

/**
 * Global error handler
 */
app.onError(errorHandler);

export default app;
