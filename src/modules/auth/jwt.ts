import jwt from '@tsndr/cloudflare-worker-jwt';
import { JWTPayload } from '../../utils/customTypes';

/**
 * Sign a JWT token with HS256 algorithm
 * @param payload - JWT payload containing user information
 * @param secret - JWT secret from environment
 * @param expiresIn - Expiry time in seconds (default: 1 hour)
 * @returns Signed JWT token string
 */
export async function signToken(
    payload: Omit<JWTPayload, 'iat' | 'exp'>,
    secret: string,
    expiresIn: number = 360000
): Promise<string> {
    const now = Math.floor(Date.now() / 1000);

    const fullPayload: JWTPayload = {
        ...payload,
        iat: now,
        exp: now + expiresIn,
    };

    const token = await jwt.sign(fullPayload, secret, { algorithm: 'HS256' });
    return token;
}

/**
 * Verify and decode a JWT token
 * @param token - JWT token string to verify
 * @param secret - JWT secret from environment
 * @returns Decoded JWT payload if valid, null otherwise
 */
export async function verifyToken(
    token: string,
    secret: string
): Promise<JWTPayload | null> {
    try {
        // Verify the token
        const isValid = await jwt.verify(token, secret, { algorithm: 'HS256' });

        if (!isValid) {
            return null;
        }

        // Decode the token
        const decoded = jwt.decode(token);

        if (!decoded || !decoded.payload) {
            return null;
        }

        const payload = decoded.payload as JWTPayload;

        // Check expiration manually
        const now = Math.floor(Date.now() / 1000);
        if (payload.exp && payload.exp < now) {
            return null;
        }

        return payload;
    } catch (error) {
        console.error('JWT verification error:', error);
        return null;
    }
}
