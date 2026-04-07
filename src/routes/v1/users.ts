import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { Env } from '../../utils/customTypes';
import { createUserSchema, updateUserSchema } from '../../schemas/v1/userSchemas';
import * as userController from '../../controllers/v1/admin/userController';
import { adminAuthenticator, userAuthenticator } from '../../middleware/authenticator';

const users = new Hono<{ Bindings: Env }>();

/**
 * GET /api/v1/users
 * Get all users (Admin only)
 */
users.get('/', adminAuthenticator, userController.getAllUsers);

/**
 * GET /api/v1/users/:id
 * Get user by ID (Admin or the user themselves)
 */
users.get('/:id', userAuthenticator, userController.getUserById);

/**
 * POST /api/v1/users
 * Create a new user (Admin only)
 */
users.post('/', adminAuthenticator, zValidator('json', createUserSchema), userController.createUser);

/**
 * PUT /api/v1/users/:id
 * Update a user (Admin or the user themselves)
 */
users.put('/:id', adminAuthenticator, zValidator('json', updateUserSchema), userController.updateUser);

/**
 * DELETE /api/v1/users/:id
 * Delete a user (Admin only)
 */
users.delete('/:id', adminAuthenticator, userController.deleteUser);

/**
 * POST /api/v1/users/:id/avatar
 * Upload user avatar (Authenticated)
 */
users.post('/:id/avatar', userAuthenticator, userController.uploadAvatar);

/**
 * GET /api/v1/users/:id/avatar
 * Get user avatar (Public)
 */
users.get('/:id/avatar', userController.getAvatar);

export default users;
