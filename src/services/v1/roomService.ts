import { D1Database } from '@cloudflare/workers-types';
import { RoomResponse, RoomRow, roomRowToResponse, PaginatedResponse, Env } from '../../utils/customTypes';
import { InternalServerError, NotFoundError } from '../../utils/errors';

/**
 * Service for managing quiz rooms
 */
export const roomService = {
    /**
     * Create a new room
     */
    async createRoom(env: Env, userId: string, data: any): Promise<RoomResponse> {
        try {
            const roomUuid = crypto.randomUUID();

            // 1. Persist in D1
            const result = await env.DB
                .prepare(`
                    INSERT INTO quiz_rooms (uuid, title, host_id, max_players, status)
                    VALUES (?, ?, ?, ?, 'waiting')
                `)
                .bind(roomUuid, data.title, userId, data.maxPlayers)
                .run();

            if (!result.success) {
                throw new InternalServerError('Failed to create room in database');
            }

            // 2. Initialize Durable Object (Optional but recommended to "wake it up")
            const id = env.QUIZ_ROOM.idFromName(roomUuid);
            const stub = env.QUIZ_ROOM.get(id);

            // Forward initialization data to DO
            await stub.fetch(`http://do/init`, {
                method: 'POST',
                body: JSON.stringify({
                    roomId: roomUuid,
                    title: data.title,
                    hostId: userId,
                    maxPlayers: data.maxPlayers
                })
            });

            const created = await this.getRoomByUuid(env.DB, roomUuid);
            if (!created) throw new InternalServerError('Failed to retrieve created room');
            return created;
        } catch (error) {
            console.error('Error in createRoom service:', error);
            throw error instanceof InternalServerError ? error : new InternalServerError('Failed to create room');
        }
    },

    /**
     * Get room by UUID
     */
    async getRoomByUuid(db: D1Database, uuid: string): Promise<RoomResponse | null> {
        const row = await db
            .prepare('SELECT * FROM quiz_rooms WHERE uuid = ?')
            .bind(uuid)
            .first<RoomRow>();

        return row ? roomRowToResponse(row) : null;
    },

    /**
     * Get all rooms with complex filtering
     */
    async getRooms(db: D1Database, payload: any): Promise<PaginatedResponse<RoomResponse>> {
        const { filters, search, options } = payload;
        const page = options?.page || 1;
        const itemsPerPage = options?.itemsPerPage || 10;
        const offset = (page - 1) * itemsPerPage;

        let query = 'SELECT * FROM quiz_rooms';
        let countQuery = 'SELECT COUNT(*) as total FROM quiz_rooms';
        const whereClauses: string[] = [];
        const params: any[] = [];

        // 1. Status/Host Filters
        if (filters?.status?.length) {
            whereClauses.push(`status IN (${filters.status.map(() => '?').join(',')})`);
            params.push(...filters.status);
        }
        if (filters?.hostId?.length) {
            whereClauses.push(`host_id IN (${filters.hostId.map(() => '?').join(',')})`);
            params.push(...filters.hostId);
        }

        // 2. Search
        if (search?.length) {
            const searchConditions: string[] = [];
            for (const item of search) {
                const fields = item.fields || ['title'];
                const validFields = ['title', 'status', 'host_id', 'uuid'];
                const filteredFields = fields.filter((f: string) => validFields.includes(f));

                if (filteredFields.length === 0) continue;

                const term = item.term;
                if (!term) continue;

                const pattern = `${item.startsWith ? '' : '%'}${term}${item.endsWith ? '' : '%'}`;
                const fieldConditions = filteredFields.map((f: string) => `${f} LIKE ?`).join(' OR ');
                searchConditions.push(`(${fieldConditions})`);
                filteredFields.forEach(() => params.push(pattern));
            }
            if (searchConditions.length) {
                whereClauses.push(`(${searchConditions.join(' AND ')})`);
            }
        }

        if (whereClauses.length) {
            const whereStr = ` WHERE ${whereClauses.join(' AND ')}`;
            query += whereStr;
            countQuery += whereStr;
        }

        // 3. Sorting
        if (options?.sortBy?.length) {
            const sortClauses = options.sortBy.map((field: string, index: number) => {
                const direction = options.sortDesc?.[index] ? 'DESC' : 'ASC';
                return `${field} ${direction}`;
            });
            query += ` ORDER BY ${sortClauses.join(', ')}`;
        } else {
            query += ' ORDER BY created_at DESC';
        }

        // 4. Pagination
        query += ' LIMIT ? OFFSET ?';
        const finalParams = [...params, itemsPerPage, offset];

        try {
            const [results, countResult] = await Promise.all([
                db.prepare(query).bind(...finalParams).all<RoomRow>(),
                db.prepare(countQuery).bind(...params).first<{ total: number }>()
            ]);

            const total = countResult?.total || 0;
            return {
                data: (results.results || []).map(roomRowToResponse),
                pagination: {
                    page,
                    limit: itemsPerPage,
                    total,
                    totalPages: Math.ceil(total / itemsPerPage)
                }
            };
        } catch (error) {
            console.error('Error in getRooms service:', error);
            throw new InternalServerError('Failed to fetch rooms');
        }
    },

    /**
     * Update room
     */
    async updateRoom(env: Env, uuid: string, data: any): Promise<RoomResponse> {
        try {
            const existing = await this.getRoomByUuid(env.DB, uuid);
            if (!existing) throw new NotFoundError('Room');

            const updates: string[] = [];
            const values: any[] = [];

            const fields = ['title', 'maxPlayers', 'status'];
            for (const field of fields) {
                if (data[field] !== undefined) {
                    const dbField = field === 'maxPlayers' ? 'max_players' : field;
                    updates.push(`${dbField} = ?`);
                    values.push(data[field]);
                }
            }

            if (updates.length > 0) {
                updates.push('updated_at = CURRENT_TIMESTAMP');
                const query = `UPDATE quiz_rooms SET ${updates.join(', ')} WHERE uuid = ?`;
                values.push(uuid);

                const result = await env.DB.prepare(query).bind(...values).run();
                if (!result.success) throw new InternalServerError('Failed to update room in database');

                // If specialized state changes, notify Durable Object
                const id = env.QUIZ_ROOM.idFromName(uuid);
                const stub = env.QUIZ_ROOM.get(id);
                await stub.fetch(`http://do/update`, {
                    method: 'PATCH',
                    body: JSON.stringify(data)
                });
            }

            return (await this.getRoomByUuid(env.DB, uuid))!;
        } catch (error) {
            console.error('Error in updateRoom service:', error);
            throw error instanceof NotFoundError ? error : new InternalServerError('Failed to update room');
        }
    },

    /**
     * Delete room
     */
    async deleteRoom(db: D1Database, uuid: string): Promise<boolean> {
        try {
            const result = await db.prepare('DELETE FROM quiz_rooms WHERE uuid = ?').bind(uuid).run();
            return result.success;
        } catch (error) {
            console.error('Error in deleteRoom service:', error);
            throw new InternalServerError('Failed to delete room');
        }
    }
};
