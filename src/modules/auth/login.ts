import { verifyPassword } from '../../utils/password';
import { User, UserRow, userRowToUser } from '../../utils/customTypes';

/**
 * Custom error for authentication failures
 */
export class UnauthorizedError extends Error {
    constructor(message: string = 'Invalid credentials') {
        super(message);
        this.name = 'UnauthorizedError';
    }
}

/**
 * Login user with email and password
 * @param db - D1 Database instance
 * @param email - User email
 * @param password - Plain text password
 * @returns User object (without password) if credentials are valid
 * @throws UnauthorizedError if credentials are invalid
 */
export async function loginUser(
    db: D1Database,
    email: string,
    password: string
): Promise<User> {
    try {
        // Find user by email
        const userRow = await db
            .prepare(`
        SELECT id, uuid, email, username, password, role, avatar_url,
               total_score, total_games, global_rank, created_at, updated_at
        FROM users 
        WHERE email = ?
      `)
            .bind(email)
            .first<UserRow>();

        // User not found
        if (!userRow) {
            throw new UnauthorizedError('Invalid email or password');
        }

        // Verify password
        const isPasswordValid = await verifyPassword(password, userRow.password);

        if (!isPasswordValid) {
            throw new UnauthorizedError('Invalid email or password');
        }

        // Return user without password
        return userRowToUser(userRow);
    } catch (error) {
        if (error instanceof UnauthorizedError) {
            throw error;
        }
        console.error('Login error:', error);
        throw new UnauthorizedError('Login failed');
    }
}
