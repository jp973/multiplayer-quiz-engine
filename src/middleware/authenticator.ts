import { Context, Next } from 'hono';
import { verifyToken } from '../modules/auth/jwt';
import { JWTPayload, Env, UserRow } from '../utils/customTypes';
import { USER_ROLES } from '../utils/constant';

/**
 * Role-based Authenticator (Strict)
 * Verifies JWT and checks user existence/role in D1 database.
 */
export const roleAuthenticator = (role: USER_ROLES) => {
    return async (c: Context<{ Bindings: Env; Variables: { user: JWTPayload } }>, next: Next): Promise<Response | void> => {
        try {
            const authHeader = c.req.header('Authorization');
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                return c.json({
                    isSuccess: false,
                    message: 'Unauthorized',
                    status: 401,
                    toastMessage: 'Unauthorized',
                }, 401);
            }

            const token = authHeader.split(' ')[1];
            const secret = c.env.JWT_SECRET;
            if (!secret) {
                console.error('JWT_SECRET not configured');
                return c.json({ error: 'Server configuration error' }, 500);
            }

            const payload = await verifyToken(token, secret);
            if (!payload) {
                return c.json({
                    isSuccess: false,
                    message: 'Unauthorized',
                    status: 401,
                    toastMessage: 'Unauthorized',
                }, 401);
            }

            // Verify user in database and check role
            const userRow = await c.env.DB.prepare(
                'SELECT * FROM users WHERE uuid = ? AND role = ?'
            )
                .bind(payload.user_id, role)
                .first<UserRow>();

            if (!userRow) {
                return c.json({
                    isSuccess: false,
                    message: 'Unauthorized',
                    status: 401,
                    toastMessage: 'Unauthorized',
                }, 401);
            }

            c.set('user', payload);
            return await next();
        } catch (error) {
            console.error('Authentication error:', error);
            return c.json({
                isSuccess: false,
                message: 'Unauthorized',
                status: 401,
                toastMessage: 'Unauthorized',
            }, 401);
        }
    };
};

/**
 * Base JWT Authenticator (Lightweight)
 * Only verifies the JWT payload.
 */
export async function jwtAuthenticator(
    c: Context<{ Bindings: Env; Variables: { user: JWTPayload } }>,
    next: Next
): Promise<Response | void> {
    try {
        const authHeader = c.req.header('Authorization');
        if (!authHeader) return c.json({ error: 'No authorization header provided' }, 401);

        const parts = authHeader.split(' ');
        if (parts.length !== 2 || parts[0] !== 'Bearer') return c.json({ error: 'Invalid format' }, 401);

        const token = parts[1];
        const secret = c.env.JWT_SECRET;
        const payload = await verifyToken(token, secret);

        if (!payload) return c.json({ error: 'Invalid or expired token' }, 401);

        c.set('user', payload);
        await next();
    } catch (error) {
        console.error('Auth middleware error:', error);
        return c.json({ error: 'Authentication failed' }, 401);
    }
}

/**
 * Convenience authenticators for specific roles
 */
export const adminAuthenticator = roleAuthenticator(USER_ROLES.ADMIN);
export const userAuthenticator = roleAuthenticator(USER_ROLES.USER);
export const adminOrUser = jwtAuthenticator; // For routes that accept any authenticated user

/**
 * Type helper to get user from context
 */
export function getAuthUser(c: Context): JWTPayload {
    return c.get('user') as JWTPayload;
}
