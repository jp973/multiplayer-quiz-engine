import { ContentfulStatusCode } from 'hono/utils/http-status';

/**
 * Custom error classes for better error handling
 */

export class HttpError extends Error {
    constructor(
        public status: ContentfulStatusCode,
        message: string,
        public details?: unknown
    ) {
        super(message);
        this.name = 'HttpError';
    }
}

export class NotFoundError extends HttpError {
    constructor(resource: string = 'Resource') {
        super(404, `${resource} not found`);
        this.name = 'NotFoundError';
    }
}

export class BadRequestError extends HttpError {
    constructor(message: string = 'Bad request', details?: unknown) {
        super(400, message, details);
        this.name = 'BadRequestError';
    }
}

export class UnauthorizedError extends HttpError {
    constructor(message: string = 'Unauthorized') {
        super(401, message);
        this.name = 'UnauthorizedError';
    }
}

export class ForbiddenError extends HttpError {
    constructor(message: string = 'Forbidden') {
        super(403, message);
        this.name = 'ForbiddenError';
    }
}

export class ConflictError extends HttpError {
    constructor(message: string = 'Resource already exists') {
        super(409, message);
        this.name = 'ConflictError';
    }
}

export class ValidationError extends HttpError {
    constructor(message: string = 'Validation failed', details?: unknown) {
        super(422, message, details);
        this.name = 'ValidationError';
    }
}

export class InternalServerError extends HttpError {
    constructor(message: string = 'Internal server error') {
        super(500, message);
        this.name = 'InternalServerError';
    }
}
