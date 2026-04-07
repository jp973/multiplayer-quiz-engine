import { z } from 'zod';

/**
 * Schema for creating a new user
 */
export const createUserSchema = z.object({
    email: z.string().email('Invalid email format'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    avatarUrl: z.string().url('Invalid URL format').optional(),
});

/**
 * Schema for updating a user
 */
export const updateUserSchema = z.object({
    email: z.string().email('Invalid email format').optional(),
    password: z.string().min(8, 'Password must be at least 8 characters').optional(),
    avatarUrl: z.string().url('Invalid URL format').optional(),
}).refine(
    (data) => Object.keys(data).length > 0,
    {
        message: 'At least one field must be provided for update',
    }
);

/**
 * Schema for user ID parameter
 */
export const userIdSchema = z.object({
    id: z.string().regex(/^\d+$/, 'ID must be a number').transform(Number),
});

/**
 * Schema for pagination query parameters
 */
export const paginationSchema = z.object({
    page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
    limit: z.string().regex(/^\d+$/).transform(Number).optional().default('10'),
});

/**
 * Type inference from schemas
 */
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UserIdParam = z.infer<typeof userIdSchema>;
export type PaginationQuery = z.infer<typeof paginationSchema>;
