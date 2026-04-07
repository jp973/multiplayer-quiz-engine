import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { Env } from '../../utils/customTypes';
import { registerSchema, loginSchema, refreshSchema, logoutSchema } from '../../schemas/v1/authSchemas';
import { register, login, refresh, logout, getCurrentUser } from '../../controllers/v1/user/auth';
import { jwtAuthenticator } from '../../middleware/authenticator';

const auth = new Hono<{ Bindings: Env }>();

/**
 * POST /api/v1/auth/register
 * Register a new user
 */
auth.post('/register', zValidator('json', registerSchema), register);

/**
 * POST /api/v1/auth/login
 * Login user
 */
auth.post('/login', zValidator('json', loginSchema), login);

/**
 * POST /api/v1/auth/refresh
 * Refresh access token
 */
auth.post('/refresh', zValidator('json', refreshSchema), refresh);

/**
 * POST /api/v1/auth/logout
 * Logout user
 */
auth.post('/logout', zValidator('json', logoutSchema), logout);

/**
 * GET /api/v1/auth/me
 * Get current authenticated user (protected route)
 */
auth.get('/me', jwtAuthenticator, getCurrentUser);

export default auth;
