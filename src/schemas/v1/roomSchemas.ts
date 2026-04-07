import { z } from 'zod';

/**
 * Common search and pagination schemas (imported or redefined if shared)
 * For now, mirroring the question schema structure
 */
const searchItemSchema = z.object({
    term: z.string().optional(),
    fields: z.array(z.string()).optional(),
    startsWith: z.boolean().optional(),
    endsWith: z.boolean().optional(),
});

const paginationSchema = z.object({
    page: z.number().int().min(1).default(1),
    itemsPerPage: z.number().int().min(1).max(100).default(10),
    sortBy: z.array(z.string()).optional(),
    sortDesc: z.array(z.boolean()).optional(),
});

/**
 * Room creation schema
 */
export const createRoomSchema = z.object({
    title: z.string().min(3, 'Title must be at least 3 characters').max(100),
    maxPlayers: z.preprocess(
        (val) => (typeof val === 'string' ? parseInt(val, 10) : val),
        z.number().int().min(2).max(10).default(4)
    )
});

/**
 * Room update schema
 */
export const updateRoomSchema = z.object({
    title: z.string().min(3).max(100).optional(),
    maxPlayers: z.preprocess(
        (val) => (typeof val === 'string' ? parseInt(val, 10) : val),
        z.number().int().min(2).max(10).optional()
    ),
    status: z.enum(['waiting', 'active', 'completed']).optional(),
}).refine(data => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update"
});

/**
 * Get all rooms schema (Search/Filter)
 */
export const getAllRoomsSchema = z.object({
    filters: z.object({
        status: z.array(z.string()).optional(),
        hostId: z.array(z.string()).optional(),
    }).optional(),
    search: z.array(searchItemSchema).optional(),
    options: paginationSchema.optional(),
});
