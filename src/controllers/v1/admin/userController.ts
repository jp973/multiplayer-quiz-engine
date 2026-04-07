import { Context } from 'hono';
import { Env } from '../../../utils/customTypes';
import * as userService from '../../../services/v1/userService';
import * as storageService from '../../../services/v1/storageService';
import { successResponse, errorResponse } from '../../../utils/response';
import { userToResponse } from '../../../utils/customTypes';
import { CreateUserInput, UpdateUserInput } from '../../../schemas/v1/userSchemas';

/**
 * Get all users
 */
export async function getAllUsers(c: Context<{ Bindings: Env }>) {
    try {
        const users = await userService.getAllUsers(c.env.DB);
        const usersResponse = users.map(userToResponse);

        return c.json(
            successResponse({
                data: usersResponse,
                message: 'Users retrieved successfully',
            })
        );
    } catch (error) {
        console.error('Error in getAllUsers controller:', error);
        return c.json(
            errorResponse({
                message: 'Failed to retrieve users',
                error: error instanceof Error ? error.message : 'Unknown error',
            }),
            500
        );
    }
}

/**
 * Get user by ID
 */
export async function getUserById(c: Context<{ Bindings: Env }>) {
    try {
        const id = Number(c.req.param('id'));

        if (isNaN(id)) {
            return c.json(
                errorResponse({
                    message: 'Invalid user ID',
                    status: 400,
                }),
                400
            );
        }

        const user = await userService.getUserById(c.env.DB, id);

        if (!user) {
            return c.json(
                errorResponse({
                    message: 'User not found',
                    status: 404,
                }),
                404
            );
        }

        return c.json(
            successResponse({
                data: userToResponse(user),
                message: 'User retrieved successfully',
            })
        );
    } catch (error) {
        console.error('Error in getUserById controller:', error);
        return c.json(
            errorResponse({
                message: 'Failed to retrieve user',
                error: error instanceof Error ? error.message : 'Unknown error',
            }),
            500
        );
    }
}

/**
 * Create a new user
 */
export async function createUser(c: Context<{ Bindings: Env }>) {
    try {
        const userData: CreateUserInput = await c.req.json();

        const newUser = await userService.createUser(c.env.DB, userData);

        return c.json(
            successResponse({
                data: userToResponse(newUser),
                message: 'User created successfully',
                status: 201,
            }),
            201
        );
    } catch (error) {
        console.error('Error in createUser controller:', error);

        if (error instanceof Error && error.message.includes('already exists')) {
            return c.json(
                errorResponse({
                    message: error.message,
                    status: 409,
                }),
                409
            );
        }

        return c.json(
            errorResponse({
                message: 'Failed to create user',
                error: error instanceof Error ? error.message : 'Unknown error',
            }),
            500
        );
    }
}

/**
 * Update a user
 */
export async function updateUser(c: Context<{ Bindings: Env }>) {
    try {
        const id = Number(c.req.param('id'));

        if (isNaN(id)) {
            return c.json(
                errorResponse({
                    message: 'Invalid user ID',
                    status: 400,
                }),
                400
            );
        }

        const userData: UpdateUserInput = await c.req.json();

        const updatedUser = await userService.updateUser(c.env.DB, id, userData);

        return c.json(
            successResponse({
                data: userToResponse(updatedUser),
                message: 'User updated successfully',
            })
        );
    } catch (error) {
        console.error('Error in updateUser controller:', error);

        if (error instanceof Error) {
            if (error.message.includes('not found')) {
                return c.json(
                    errorResponse({
                        message: error.message,
                        status: 404,
                    }),
                    404
                );
            }

            if (error.message.includes('already in use')) {
                return c.json(
                    errorResponse({
                        message: error.message,
                        status: 409,
                    }),
                    409
                );
            }
        }

        return c.json(
            errorResponse({
                message: 'Failed to update user',
                error: error instanceof Error ? error.message : 'Unknown error',
            }),
            500
        );
    }
}

/**
 * Delete a user
 */
export async function deleteUser(c: Context<{ Bindings: Env }>) {
    try {
        const id = Number(c.req.param('id'));

        if (isNaN(id)) {
            return c.json(
                errorResponse({
                    message: 'Invalid user ID',
                    status: 400,
                }),
                400
            );
        }

        await userService.deleteUser(c.env.DB, id);

        // Also delete avatar if exists
        try {
            await storageService.deleteAvatar(c.env.STORAGE, id);
        } catch (err) {
            // Avatar deletion is not critical, just log it
            console.warn('Failed to delete user avatar:', err);
        }

        return c.json(
            successResponse({
                message: 'User deleted successfully',
            })
        );
    } catch (error) {
        console.error('Error in deleteUser controller:', error);

        if (error instanceof Error && error.message.includes('not found')) {
            return c.json(
                errorResponse({
                    message: error.message,
                    status: 404,
                }),
                404
            );
        }

        return c.json(
            errorResponse({
                message: 'Failed to delete user',
                error: error instanceof Error ? error.message : 'Unknown error',
            }),
            500
        );
    }
}

/**
 * Upload user avatar
 */
export async function uploadAvatar(c: Context<{ Bindings: Env }>) {
    try {
        const id = Number(c.req.param('id'));

        if (isNaN(id)) {
            return c.json(
                errorResponse({
                    message: 'Invalid user ID',
                    status: 400,
                }),
                400
            );
        }

        // Check if user exists
        const user = await userService.getUserById(c.env.DB, id);
        if (!user) {
            return c.json(
                errorResponse({
                    message: 'User not found',
                    status: 404,
                }),
                404
            );
        }

        // Get file from request body
        const contentType = c.req.header('content-type') || 'application/octet-stream';
        const fileBuffer = await c.req.arrayBuffer();

        if (fileBuffer.byteLength === 0) {
            return c.json(
                errorResponse({
                    message: 'No file provided',
                    status: 400,
                }),
                400
            );
        }

        // Upload to R2
        const avatarKey = await storageService.uploadAvatar(c.env.STORAGE, id, fileBuffer, contentType);

        // Generate avatar URL
        const baseUrl = new URL(c.req.url).origin;
        const avatarUrl = storageService.generateAvatarUrl(id, baseUrl);

        // Update user with avatar URL
        await userService.updateUserAvatar(c.env.DB, id, avatarUrl);

        return c.json(
            successResponse({
                data: { avatarUrl, avatarKey },
                message: 'Avatar uploaded successfully',
            })
        );
    } catch (error) {
        console.error('Error in uploadAvatar controller:', error);
        return c.json(
            errorResponse({
                message: 'Failed to upload avatar',
                error: error instanceof Error ? error.message : 'Unknown error',
            }),
            500
        );
    }
}

/**
 * Get user avatar
 */
export async function getAvatar(c: Context<{ Bindings: Env }>) {
    try {
        const id = Number(c.req.param('id'));

        if (isNaN(id)) {
            return c.json(
                errorResponse({
                    message: 'Invalid user ID',
                    status: 400,
                }),
                400
            );
        }

        const avatar = await storageService.getAvatar(c.env.STORAGE, id);

        if (!avatar) {
            return c.json(
                errorResponse({
                    message: 'Avatar not found',
                    status: 404,
                }),
                404
            );
        }

        // Return the image
        return new Response(avatar.body, {
            headers: {
                'Content-Type': avatar.httpMetadata?.contentType || 'image/jpeg',
                'Cache-Control': 'public, max-age=31536000',
            },
        });
    } catch (error) {
        console.error('Error in getAvatar controller:', error);
        return c.json(
            errorResponse({
                message: 'Failed to retrieve avatar',
                error: error instanceof Error ? error.message : 'Unknown error',
            }),
            500
        );
    }
}
