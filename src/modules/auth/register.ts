import { hashPassword } from '../../utils/password';
import { ConflictError, InternalServerError } from '../../utils/errors';
import { User, UserRow, userRowToUser } from '../../utils/customTypes';

/**
 * Check if email exists in database
 */
async function emailExists(db: D1Database, email: string): Promise<boolean> {
    const result = await db
        .prepare('SELECT id FROM users WHERE email = ?')
        .bind(email)
        .first();
    return result !== null;
}

/**
 * Check if username exists in database
 */
async function usernameExists(db: D1Database, username: string): Promise<boolean> {
    const result = await db
        .prepare('SELECT id FROM users WHERE username = ?')
        .bind(username)
        .first();
    return result !== null;
}

/**
 * Register a new user
 * @param db - D1 Database instance
 * @param email - User email
 * @param username - User username
 * @param password - Plain text password (will be hashed)
 * @returns Created user (without password)
 */
export async function registerUser(
    db: D1Database,
    email: string,
    username: string,
    password: string
): Promise<User> {
    try {
        // Check if email already exists
        if (await emailExists(db, email)) {
            throw new ConflictError('Email already exists');
        }

        // Check if username already exists
        if (await usernameExists(db, username)) {
            throw new ConflictError('Username already exists');
        }

        // Generate UUID
        const uuid = crypto.randomUUID();

        // Hash password
        const passwordHash = await hashPassword(password);

        // Insert user with all fields
        const result = await db
            .prepare(`
        INSERT INTO users (
          uuid, email, username, password, 
          total_score, total_games, global_rank, role
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
            .bind(
                uuid,
                email,
                username,
                passwordHash,
                0,  // total_score
                0,  // total_games
                0,  // global_rank
                'user' // role
            )
            .run();

        if (!result.success) {
            throw new InternalServerError('Failed to create user');
        }

        // Fetch the created user
        const createdUser = await db
            .prepare(`
        SELECT id, uuid, email, username, password, avatar_url,
               total_score, total_games, global_rank, created_at, updated_at
        FROM users 
        WHERE id = ?
      `)
            .bind(result.meta.last_row_id)
            .first<UserRow>();

        if (!createdUser) {
            throw new InternalServerError('Failed to fetch created user');
        }

        return userRowToUser(createdUser);
    } catch (error) {
        if (error instanceof ConflictError || error instanceof InternalServerError) {
            throw error;
        }
        console.error('Registration error:', error);
        throw new InternalServerError('Failed to register user');
    }
}
