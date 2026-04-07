import { Context } from 'hono';
import { Env, JWTPayload } from '../../../utils/customTypes';
import { roomService } from '../../../services/v1/roomService';
import { successResponse, errorResponse } from '../../../utils/response';
import { getAllRoomsSchema } from '../../../schemas/v1/roomSchemas';

/**
 * Room Controller
 */
export const roomController = {
    /**
     * Create a new room
     */
    async create(c: Context<{ Bindings: Env; Variables: { user: JWTPayload } }>) {
        try {
            const user = c.get('user');
            const body = await c.req.json();
            const room = await roomService.createRoom(c.env as any, user.user_id, body);

            return c.json(successResponse({
                data: room,
                message: 'Room created successfully',
                status: 201
            }), 201);
        } catch (error) {
            console.error('Controller error in create room:', error);
            return c.json(errorResponse({
                message: 'Failed to create room',
                error: error instanceof Error ? error.message : 'Unknown error'
            }), 500);
        }
    },

    /**
     * Get all rooms with filters (Search)
     */
    async search(c: Context<{ Bindings: Env }>) {
        try {
            let body = {};
            try {
                body = await c.req.json();
            } catch (e) {
                // Empty body is valid
            }

            if (Object.keys(body).length > 0) {
                const validation = getAllRoomsSchema.safeParse(body);
                if (!validation.success) {
                    return c.json(errorResponse({
                        message: 'Invalid request data',
                        error: JSON.stringify(validation.error.format())
                    }), 400);
                }
            }

            const result = await roomService.getRooms(c.env.DB, body);

            return c.json({
                status: 200,
                message: 'Rooms retrieved successfully',
                data: {
                    totalCount: result.pagination.total,
                    tableData: result.data
                }
            });
        } catch (error) {
            console.error('Controller error in search rooms:', error);
            return c.json(errorResponse({
                message: 'Failed to fetch rooms',
                error: error instanceof Error ? error.message : 'Unknown error'
            }), 500);
        }
    },

    /**
     * Get room by ID
     */
    async getById(c: Context<{ Bindings: Env }>) {
        try {
            const uuid = c.req.param('id');
            const room = await roomService.getRoomByUuid(c.env.DB, uuid);

            if (!room) {
                return c.json(errorResponse({
                    message: 'Room not found',
                    status: 404
                }), 404);
            }

            return c.json(successResponse({
                data: room,
                message: 'Room details retrieved successfully'
            }));
        } catch (error) {
            console.error('Controller error in get room by ID:', error);
            return c.json(errorResponse({
                message: 'Failed to fetch room details',
                error: error instanceof Error ? error.message : 'Unknown error'
            }), 500);
        }
    },

    /**
     * Update room metadata
     */
    async update(c: Context<{ Bindings: Env }>) {
        try {
            const uuid = c.req.param('id');
            const body = await c.req.json();
            const room = await roomService.updateRoom(c.env as any, uuid, body);

            return c.json(successResponse({
                data: room,
                message: 'Room updated successfully'
            }));
        } catch (error: any) {
            console.error('Controller error in update room:', error);
            const status = error.name === 'NotFoundError' ? 404 : 500;
            return c.json(errorResponse({
                message: 'Failed to update room',
                status,
                error: error instanceof Error ? error.message : 'Unknown error'
            }), status);
        }
    },

    /**
     * Delete room record from D1
     */
    async delete(c: Context<{ Bindings: Env }>) {
        try {
            const uuid = c.req.param('id');
            await roomService.deleteRoom(c.env.DB, uuid);

            return c.json(successResponse({
                message: 'Room deleted successfully'
            }));
        } catch (error) {
            console.error('Controller error in delete room:', error);
            return c.json(errorResponse({
                message: 'Failed to delete room',
                error: error instanceof Error ? error.message : 'Unknown error'
            }), 500);
        }
    }
};
