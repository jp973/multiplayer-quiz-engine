import { Context, Next } from 'hono';

/**
 * Simple in-memory rate limiting middleware
 * Note: For production, use Durable Objects or KV for distributed rate limiting
 */

interface RateLimitEntry {
    timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitEntry>();

/**
 * Rate limiting middleware
 * @param maxRequests - Maximum number of requests allowed in the time window
 * @param windowMs - Time window in milliseconds
 */
export function rateLimit(maxRequests: number = 100, windowMs: number = 60000) {
    return async (c: Context, next: Next): Promise<Response | void> => {
        // Get client IP from Cloudflare headers
        const ip = c.req.header('CF-Connecting-IP') || c.req.header('x-forwarded-for') || 'unknown';
        const now = Date.now();

        // Get or create rate limit entry
        let entry = rateLimitStore.get(ip);
        if (!entry) {
            entry = { timestamps: [] };
            rateLimitStore.set(ip, entry);
        }

        // Filter out old timestamps outside the window
        entry.timestamps = entry.timestamps.filter(timestamp => now - timestamp < windowMs);

        // Check if rate limit exceeded
        if (entry.timestamps.length >= maxRequests) {
            return c.json(
                {
                    isSuccess: false,
                    status: 429,
                    message: 'Too many requests',
                    toastMessage: 'Too many requests. Please try again later.',
                },
                429
            );
        }

        // Add current timestamp
        entry.timestamps.push(now);

        // Clean up old entries periodically (every 1000 requests)
        if (Math.random() < 0.001) {
            cleanupOldEntries(windowMs);
        }

        return await next();
    };
}

/**
 * Clean up old rate limit entries
 */
function cleanupOldEntries(windowMs: number): void {
    const now = Date.now();
    for (const [ip, entry] of rateLimitStore.entries()) {
        entry.timestamps = entry.timestamps.filter(timestamp => now - timestamp < windowMs);
        if (entry.timestamps.length === 0) {
            rateLimitStore.delete(ip);
        }
    }
}
