import { User, UserRow, userRowToUser } from '../../utils/customTypes';
import { CreateUserInput, UpdateUserInput } from '../../schemas/v1/userSchemas';
import { hashPassword } from '../../utils/password';
import { NotFoundError, ConflictError, InternalServerError } from '../../utils/errors';

/**
 * Get all users from database
 */
export async function getAllUsers(db: D1Database): Promise<User[]> {
    try {
        const { results } = await db
            .prepare(`
                SELECT id, uuid, email, username, password, role, avatar_url, 
                       total_score, total_games, global_rank, created_at, updated_at 
                FROM users 
                ORDER BY created_at DESC
            `)
            .all<UserRow>();

        return (results || []).map(userRowToUser);
    } catch (error) {
        console.error('Error fetching users:', error);
        throw new InternalServerError('Failed to fetch users');
    }
}

/**
 * Get user by ID
 */
export async function getUserById(db: D1Database, id: number): Promise<User | null> {
    try {
        const result = await db
            .prepare(`
                SELECT id, uuid, email, username, password, role, avatar_url, 
                       total_score, total_games, global_rank, created_at, updated_at 
                FROM users 
                WHERE id = ?
            `)
            .bind(id)
            .first<UserRow>();

        return result ? userRowToUser(result) : null;
    } catch (error) {
        console.error('Error fetching user by ID:', error);
        throw new InternalServerError('Failed to fetch user');
    }
}

/**
 * Get user by UUID
 */
export async function getUserByUuid(db: D1Database, uuid: string): Promise<User | null> {
    try {
        const result = await db
            .prepare(`
                SELECT id, uuid, email, username, password, role, avatar_url, 
                       total_score, total_games, global_rank, created_at, updated_at 
                FROM users 
                WHERE uuid = ?
            `)
            .bind(uuid)
            .first<UserRow>();

        return result ? userRowToUser(result) : null;
    } catch (error) {
        console.error('Error fetching user by UUID:', error);
        throw new InternalServerError('Failed to fetch user');
    }
}

/**
 * Get user by email
 */
export async function getUserByEmail(db: D1Database, email: string): Promise<User | null> {
    try {
        const result = await db
            .prepare(`
                SELECT id, uuid, email, username, password, role, avatar_url, 
                       total_score, total_games, global_rank, created_at, updated_at 
                FROM users 
                WHERE email = ?
            `)
            .bind(email)
            .first<UserRow>();

        return result ? userRowToUser(result) : null;
    } catch (error) {
        console.error('Error fetching user by email:', error);
        throw new InternalServerError('Failed to fetch user');
    }
}

/**
 * Get user by username
 */
export async function getUserByUsername(db: D1Database, username: string): Promise<User | null> {
    try {
        const result = await db
            .prepare(`
                SELECT id, uuid, email, username, password, role, avatar_url, 
                       total_score, total_games, global_rank, created_at, updated_at 
                FROM users 
                WHERE username = ?
            `)
            .bind(username)
            .first<UserRow>();

        return result ? userRowToUser(result) : null;
    } catch (error) {
        console.error('Error fetching user by username:', error);
        throw new InternalServerError('Failed to fetch user');
    }
}

/**
 * Create a new user
 */
export async function createUser(db: D1Database, userData: CreateUserInput): Promise<User> {
    try {
        // Check if user already exists
        const existingUser = await getUserByEmail(db, userData.email);
        if (existingUser) {
            throw new ConflictError('User with this email already exists');
        }

        // Hash password
        const hashedPassword = await hashPassword(userData.password);
        const uuid = crypto.randomUUID();
        const username = userData.email.split('@')[0]; // Default username from email

        // Insert user
        const result = await db
            .prepare(`
                INSERT INTO users (uuid, email, username, password, role, avatar_url) 
                VALUES (?, ?, ?, ?, ?, ?)
            `)
            .bind(uuid, userData.email, username, hashedPassword, 'user', userData.avatarUrl || null)
            .run();

        if (!result.success) {
            throw new InternalServerError('Failed to create user');
        }

        // Fetch and return the created user
        const createdUser = await getUserById(db, result.meta.last_row_id as number);
        if (!createdUser) {
            throw new InternalServerError('Failed to fetch created user');
        }

        return createdUser;
    } catch (error) {
        if (error instanceof ConflictError || error instanceof InternalServerError) {
            throw error;
        }
        console.error('Error creating user:', error);
        throw new InternalServerError('Failed to create user');
    }
}

/**
 * Update a user
 */
export async function updateUser(db: D1Database, id: number, userData: UpdateUserInput): Promise<User> {
    try {
        // Check if user exists
        const existingUser = await getUserById(db, id);
        if (!existingUser) {
            throw new NotFoundError('User');
        }

        // If email is being updated, check for conflicts
        if (userData.email && userData.email !== existingUser.email) {
            const emailExists = await getUserByEmail(db, userData.email);
            if (emailExists) {
                throw new ConflictError('Email already in use');
            }
        }

        // Build update query dynamically
        const updates: string[] = [];
        const values: (string | number | null)[] = [];

        if (userData.email !== undefined) {
            updates.push('email = ?');
            values.push(userData.email);
        }
        if (userData.password !== undefined) {
            updates.push('password = ?');
            values.push(await hashPassword(userData.password));
        }
        if (userData.avatarUrl !== undefined) {
            updates.push('avatar_url = ?');
            values.push(userData.avatarUrl || null);
        }

        // Always update updated_at
        updates.push('updated_at = CURRENT_TIMESTAMP');

        if (updates.length === 1) {
            // Only updated_at changed, return existing user
            return existingUser;
        }

        // Execute update
        const query = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;
        values.push(id);

        const result = await db.prepare(query).bind(...values).run();

        if (!result.success) {
            throw new InternalServerError('Failed to update user');
        }

        // Fetch and return updated user
        const updatedUser = await getUserById(db, id);
        if (!updatedUser) {
            throw new InternalServerError('Failed to fetch updated user');
        }

        return updatedUser;
    } catch (error) {
        if (error instanceof NotFoundError || error instanceof ConflictError || error instanceof InternalServerError) {
            throw error;
        }
        console.error('Error updating user:', error);
        throw new InternalServerError('Failed to update user');
    }
}

/**
 * Delete a user
 */
export async function deleteUser(db: D1Database, id: number): Promise<boolean> {
    try {
        // Check if user exists
        const existingUser = await getUserById(db, id);
        if (!existingUser) {
            throw new NotFoundError('User');
        }

        // Delete user
        const result = await db.prepare('DELETE FROM users WHERE id = ?').bind(id).run();

        return result.success;
    } catch (error) {
        if (error instanceof NotFoundError) {
            throw error;
        }
        console.error('Error deleting user:', error);
        throw new InternalServerError('Failed to delete user');
    }
}

/**
 * Update user avatar URL
 */
export async function updateUserAvatar(db: D1Database, id: number, avatarUrl: string): Promise<User> {
    return updateUser(db, id, { avatarUrl });
}
