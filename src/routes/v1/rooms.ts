import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { Env } from '../../utils/customTypes';
import { adminAuthenticator,adminOrUser } from '../../middleware/authenticator';
import { createRoomSchema, updateRoomSchema } from '../../schemas/v1/roomSchemas';
import { roomController } from '../../controllers/v1/admin/roomController';
import { errorResponse } from '../../utils/response';

const rooms = new Hono<{ Bindings: Env }>();

/**
 * 1. Create Quiz Room (Admin Only)
 */
rooms.post('/', adminAuthenticator, zValidator('json', createRoomSchema), roomController.create);

/**
 * 2. Search/Get All Rooms (Admin Only)
 */
rooms.post('/getAll', adminOrUser, roomController.search);

/**
 * 3. Get Room by ID (Authenticated)
 */
rooms.get('/:id', adminAuthenticator, roomController.getById);

/**
 * 4. Update Room (Admin Only)
 */
rooms.put('/:id', adminAuthenticator, zValidator('json', updateRoomSchema), roomController.update);

/**
 * 5. Delete Room (Admin Only)
 */
rooms.delete('/:id', adminAuthenticator, roomController.delete);

/**
 * 6. Connect to Room via WebSocket join room
 */
rooms.get('/:id/connect', async (c) => {
    const roomId = c.req.param('id');

    // Validate roomId is UUID-ish (simple check)
    if (!roomId || roomId.length < 32) {
        return c.json(errorResponse({ message: 'Invalid room ID', status: 400 }), 400);
    }

    try {
        // Get Durable Object stub
        // We use the roomId directly as the name for the DO instance
        const id = c.env.QUIZ_ROOM.idFromName(roomId);
        const stub = c.env.QUIZ_ROOM.get(id);

        // Forward the request to the DO
        // We preserve headers (like Authorization) and search params (token)
        const url = new URL(c.req.url);
        url.pathname = '/websocket';
        url.searchParams.set('roomId', roomId);

        return stub.fetch(new Request(url.toString(), {
            headers: c.req.raw.headers,
            method: c.req.method
        }));
    } catch (error) {
        console.error('WebSocket connection error:', error);
        return c.json(errorResponse({ message: 'Failed to connect to room' }), 500);
    }
});

export default rooms;
