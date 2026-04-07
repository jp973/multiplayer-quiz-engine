import { Context } from 'hono';
import { Env } from '../../../utils/customTypes';
import { registerUser } from '../../../modules/auth/register';
import { loginUser, UnauthorizedError } from '../../../modules/auth/login';
import { getAuthUser } from '../../../middleware/authenticator';
import { ConflictError } from '../../../utils/errors';
import { userToResponse } from '../../../utils/customTypes';
import { sessionService } from '../../../services/v1/sessionService';
import { successResponse, errorResponse } from '../../../utils/response';

/**
 * Register a new user
 * POST /api/v1/auth/register
 */
export async function register(c: Context<{ Bindings: Env }>) {
    try {
        const body = await c.req.json();
        const { email, username, password } = body;

        // Register user
        const user = await registerUser(
            c.env.DB,
            email,
            username,
            password
        );

        // Create session
        const session = await sessionService.createSession(
            c.env.DB,
            { uuid: user.uuid, username: user.username, email: user.email, role: user.role },
            c.env.JWT_SECRET
        );

        return c.json(successResponse({
            message: 'User registered successfully',
            data: session,
            status: 201
        }), 201);
    } catch (error) {
        if (error instanceof ConflictError) {
            return c.json(errorResponse({ message: error.message, status: 409 }), 409);
        }
        console.error('Registration error:', error);
        return c.json(errorResponse({ message: 'Failed to register user' }), 500);
    }
}

/**
 * Login user
 * POST /api/v1/auth/login
 */
export async function login(c: Context<{ Bindings: Env }>) {
    try {
        const body = await c.req.json();
        const { email, password } = body;

        // Authenticate user
        const user = await loginUser(c.env.DB, email, password);

        // Generate tokens
        const secret = c.env.JWT_SECRET;
        if (!secret) {
            console.error('JWT_SECRET not configured');
            return c.json(errorResponse({ message: 'Server configuration error' }), 500);
        }

        const session = await sessionService.createSession(
            c.env.DB,
            { uuid: user.uuid, username: user.username, email: user.email, role: user.role },
            secret
        );

        return c.json(successResponse({
            message: 'Login successful',
            data: session
        }));
    } catch (error) {
        if (error instanceof UnauthorizedError) {
            return c.json(errorResponse({ message: error.message, status: 401 }), 401);
        }
        console.error('Login error:', error);
        return c.json(errorResponse({ message: 'Login failed' }), 500);
    }
}

/**
 * Refresh access token
 * POST /api/v1/auth/refresh
 */
export async function refresh(c: Context<{ Bindings: Env }>) {
    try {
        const body = await c.req.json();
        const { refreshToken } = body;

        if (!refreshToken) {
            return c.json(errorResponse({ message: 'Refresh token is required', status: 400 }), 400);
        }

        const session = await sessionService.refreshSession(
            c.env.DB,
            refreshToken,
            c.env.JWT_SECRET
        );

        if (!session) {
            return c.json(errorResponse({ message: 'Invalid or expired refresh token', status: 401 }), 401);
        }

        return c.json(successResponse({
            message: 'Tokens refreshed successfully',
            data: session
        }));
    } catch (error) {
        console.error('Refresh error:', error);
        return c.json(errorResponse({ message: 'Refresh failed' }), 500);
    }
}

/**
 * Logout user
 * POST /api/v1/auth/logout
 */
export async function logout(c: Context<{ Bindings: Env }>) {
    try {
        const body = await c.req.json();
        const { refreshToken } = body;

        if (refreshToken) {
            await sessionService.revokeSession(c.env.DB, refreshToken);
        }

        return c.json(successResponse({ message: 'Logged out successfully' }));
    } catch (error) {
        console.error('Logout error:', error);
        return c.json(errorResponse({ message: 'Logout failed' }), 500);
    }
}

/**
 * Get current authenticated user
 * GET /api/v1/auth/me
 */
export async function getCurrentUser(c: Context<{ Bindings: Env }>) {
    try {
        // Get user from context (set by auth middleware)
        const authUser = getAuthUser(c);

        // Fetch full user details from database
        const userRow = await c.env.DB
            .prepare(`
        SELECT id, uuid, email, username, role, avatar_url,
               total_score, total_games, global_rank, created_at, updated_at
        FROM users 
        WHERE uuid = ?
      `)
            .bind(authUser.user_id)
            .first();

        if (!userRow) {
            return c.json(errorResponse({ message: 'User not found', status: 404 }), 404);
        }

        // Convert to User type and return response
        const user = {
            id: userRow.id as number,
            uuid: userRow.uuid as string,
            email: userRow.email as string,
            username: userRow.username as string,
            password: '', // Not used but required by type
            role: userRow.role as string,
            avatarUrl: userRow.avatar_url as string | null,
            totalScore: userRow.total_score as number,
            totalGames: userRow.total_games as number,
            globalRank: userRow.global_rank as number,
            createdAt: userRow.created_at as string,
            updatedAt: userRow.updated_at as string,
        };

        return c.json(successResponse({
            message: 'Profile fetched Successfully',
            data: userToResponse(user)
        }));
    } catch (error) {
        console.error('Get current user error:', error);
        return c.json(errorResponse({ message: 'Failed to fetch user' }), 500);
    }
}
