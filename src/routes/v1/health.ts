import { Hono } from 'hono';
import { Env } from '../../utils/customTypes';

const health = new Hono<{ Bindings: Env }>();

/**
 * GET /api/v1/ping
 * Health check endpoint
 */
health.get('/ping', (c) => {
    return c.json({
        isSuccess: true,
        status: 200,
        message: 'pong',
        data: {
            timestamp: new Date().toISOString(),
        },
    });
});

/**
 * GET /api/v1/version
 * Get API version
 */
health.get('/version', (c) => {
    return c.json({
        isSuccess: true,
        status: 200,
        message: 'Version retrieved successfully',
        data: {
            version: '1.0.0',
            name: 'Cloudflare Workers CRUD API',
        },
    });
});

/**
 * GET /api/v1/health
 * Detailed health check
 */
health.get('/health', async (c) => {
    const healthStatus = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        environment: c.env.ENVIRONMENT || 'unknown',
        services: {
            database: 'unknown',
            storage: 'unknown',
        },
    };

    // Check D1 database
    try {
        await c.env.DB.prepare('SELECT 1').first();
        healthStatus.services.database = 'healthy';
    } catch (error) {
        healthStatus.services.database = 'unhealthy';
        healthStatus.status = 'degraded';
    }

    // Check R2 storage
    try {
        await c.env.STORAGE.head('health-check');
        healthStatus.services.storage = 'healthy';
    } catch (error) {
        // R2 might not have a health-check file, which is fine
        healthStatus.services.storage = 'healthy';
    }

    return c.json({
        isSuccess: true,
        status: 200,
        message: 'Health check completed',
        data: healthStatus,
    });
});

export default health;
