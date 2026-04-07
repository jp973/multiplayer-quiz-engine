import { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { errorResponse } from '../utils/response';
import { HttpError } from '../utils/errors';

/**
 * Global error handling middleware
 */
export function errorHandler(err: Error, c: Context): Response {
    console.error(JSON.stringify({
        type: 'error',
        message: err.message,
        stack: err.stack,
        requestId: c.get('requestId'),
        timestamp: new Date().toISOString(),
    }));

    // Handle Hono's HTTPException
    if (err instanceof HTTPException) {
        return c.json(
            errorResponse({
                message: err.message,
                status: err.status,
            }),
            err.status
        );
    }

    // Handle custom HttpError
    if (err instanceof HttpError) {
        return c.json(
            errorResponse({
                message: err.message,
                status: err.status,
            }),
            err.status
        );
    }

    // Handle unknown errors
    return c.json(
        errorResponse({
            message: 'Internal server error',
            error: err.message,
        }),
        500
    );
}
