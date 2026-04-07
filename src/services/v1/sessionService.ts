import { D1Database } from '@cloudflare/workers-types';
import { signToken, verifyToken } from '../../modules/auth/jwt';
import { JWTPayload, LoginResponse, TokenResponse } from '../../utils/customTypes';

/**
 * Service for managing user sessions and refresh tokens
 */
export const sessionService = {
    /**
     * Create a new session (Access + Refresh Token)
     * @param db - D1 Database instance
     * @param user - User details for the payload
     * @param jwtSecret - Secret for signing tokens
     * @returns Access and Refresh tokens
     */
    async createSession(
        db: D1Database,
        user: { uuid: string; username: string; email: string; role: string },
        jwtSecret: string
    ): Promise<LoginResponse> {
        const payload: Omit<JWTPayload, 'iat' | 'exp'> = {
            user_id: user.uuid,
            username: user.username,
            email: user.email,
            role: user.role,
        };

        // Access Token (1 day) - dev setting
        const accessToken = await signToken(payload, jwtSecret, 24 * 3600);

        // Refresh Token (7 days)
        const refreshToken = await signToken(payload, jwtSecret, 7 * 24 * 3600);

        // Store refresh token in D1
        const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

        await db.prepare(
            'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)'
        )
            .bind(user.uuid, refreshToken, expiresAt)
            .run();

        return {
            accessToken,
            refreshToken,
            user: {
                id: user.uuid,
                username: user.username,
                email: user.email,
                role: user.role,
            },
        };
    },

    /**
     * Refresh a session using a valid refresh token
     * @param db - D1 Database instance
     * @param oldRefreshToken - The refresh token to swap
     * @param jwtSecret - Secret for signing tokens
     * @returns New tokens or null if invalid
     */
    async refreshSession(
        db: D1Database,
        oldRefreshToken: string,
        jwtSecret: string
    ): Promise<TokenResponse | null> {
        // 1. Verify JWT signature and expiry
        const payload = await verifyToken(oldRefreshToken, jwtSecret);
        if (!payload) return null;

        // 2. Check if token exists in D1 (Rotation & Revocation check)
        const storedToken = await db.prepare(
            'SELECT * FROM refresh_tokens WHERE token = ? AND user_id = ?'
        )
            .bind(oldRefreshToken, payload.user_id)
            .first();

        if (!storedToken) return null;

        // 3. Delete old token (Rotation)
        await db.prepare('DELETE FROM refresh_tokens WHERE token = ?')
            .bind(oldRefreshToken)
            .run();

        // 4. Generate new pair
        const userPayload: Omit<JWTPayload, 'iat' | 'exp'> = {
            user_id: payload.user_id,
            username: payload.username,
            email: payload.email,
            role: payload.role,
        };

        const newAccessToken = await signToken(userPayload, jwtSecret, 3600);
        const newRefreshToken = await signToken(userPayload, jwtSecret, 7 * 24 * 3600);

        // 5. Store new refresh token
        const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
        await db.prepare(
            'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)'
        )
            .bind(payload.user_id, newRefreshToken, expiresAt)
            .run();

        return {
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
        };
    },

    /**
     * Revoke a refresh token (Logout)
     * @param db - D1 Database instance
     * @param refreshToken - The token to revoke
     */
    async revokeSession(db: D1Database, refreshToken: string): Promise<void> {
        await db.prepare('DELETE FROM refresh_tokens WHERE token = ?')
            .bind(refreshToken)
            .run();
    },

    /**
     * Revoke all sessions for a user
     * @param db - D1 Database instance
     * @param userId - User UUID
     */
    async revokeAllUserSessions(db: D1Database, userId: string): Promise<void> {
        await db.prepare('DELETE FROM refresh_tokens WHERE user_id = ?')
            .bind(userId)
            .run();
    }
};
