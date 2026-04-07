import { D1Database } from '@cloudflare/workers-types';
import { Question, QuestionRow, questionRowToQuestion, PaginatedResponse } from '../../utils/customTypes';
import { InternalServerError, NotFoundError } from '../../utils/errors';

/**
 * Service for managing questions
 */
export const questionService = {
    /**
     * Create a new question
     */
    async createQuestion(db: D1Database, data: any): Promise<Question> {
        try {
            const uuid = crypto.randomUUID();
            const result = await db
                .prepare(`
                    INSERT INTO questions (
                        uuid, text, options, correct_option_index, 
                        difficulty, category, explanation
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                `)
                .bind(
                    uuid,
                    data.text,
                    JSON.stringify(data.options),
                    data.correctOptionIndex,
                    data.difficulty,
                    data.category,
                    data.explanation || null
                )
                .run();

            if (!result.success) {
                throw new InternalServerError('Failed to create question');
            }

            const created = await this.getQuestionByUuid(db, uuid);
            if (!created) throw new InternalServerError('Failed to retrieve created question');
            return created;
        } catch (error) {
            console.error('Error in createQuestion:', error);
            throw error instanceof InternalServerError ? error : new InternalServerError('Failed to create question');
        }
    },

    /**
     * Get question by UUID
     */
    async getQuestionByUuid(db: D1Database, uuid: string): Promise<Question | null> {
        const row = await db
            .prepare('SELECT * FROM questions WHERE uuid = ?')
            .bind(uuid)
            .first<QuestionRow>();

        return row ? questionRowToQuestion(row) : null;
    },

    /**
     * Get all questions with complex filtering
     */
    async getQuestions(db: D1Database, payload: any): Promise<PaginatedResponse<Question>> {
        const { filters, search, options } = payload;
        const page = options?.page || 1;
        const itemsPerPage = options?.itemsPerPage || 10;
        const offset = (page - 1) * itemsPerPage;

        let query = 'SELECT * FROM questions';
        let countQuery = 'SELECT COUNT(*) as total FROM questions';
        const whereClauses: string[] = [];
        const params: any[] = [];

        // 1. Difficulty/Category Filters
        if (filters?.difficulty?.length) {
            whereClauses.push(`difficulty IN (${filters.difficulty.map(() => '?').join(',')})`);
            params.push(...filters.difficulty);
        }
        if (filters?.category?.length) {
            whereClauses.push(`category IN (${filters.category.map(() => '?').join(',')})`);
            params.push(...filters.category);
        }

        // 2. Complex Search
        if (search?.length) {
            const searchConditions: string[] = [];
            for (const item of search) {
                const fields = item.fields || ['text', 'explanation'];

                // Validate fields to prevent SQL injection/errors
                const validFields = ['text', 'explanation', 'category', 'difficulty'];
                const filteredFields = fields.filter((f: string) => validFields.includes(f));

                if (filteredFields.length === 0) {
                    searchConditions.push('1=0');
                    continue;
                }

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
                db.prepare(query).bind(...finalParams).all<QuestionRow>(),
                db.prepare(countQuery).bind(...params).first<{ total: number }>()
            ]);

            const total = countResult?.total || 0;
            return {
                data: (results.results || []).map(questionRowToQuestion),
                pagination: {
                    page,
                    limit: itemsPerPage,
                    total,
                    totalPages: Math.ceil(total / itemsPerPage)
                }
            };
        } catch (error) {
            console.error('Error in getQuestions:', error);
            throw new InternalServerError('Failed to fetch questions');
        }
    },

    /**
     * Get random questions for game
     */
    async getRandomQuestions(db: D1Database, filters: any): Promise<Question[]> {
        const difficulty = filters.difficulty;
        const category = filters.category;
        const count = filters.count || 10;

        let query = 'SELECT * FROM questions';
        const whereClauses: string[] = [];
        const params: any[] = [];

        if (difficulty) {
            whereClauses.push('difficulty = ?');
            params.push(difficulty);
        }
        if (category) {
            whereClauses.push('category = ?');
            params.push(category);
        }

        if (whereClauses.length) {
            query += ` WHERE ${whereClauses.join(' AND ')}`;
        }

        query += ' ORDER BY RANDOM() LIMIT ?';
        params.push(count);

        try {
            const { results } = await db.prepare(query).bind(...params).all<QuestionRow>();
            return (results || []).map(questionRowToQuestion);
        } catch (error) {
            console.error('Error in getRandomQuestions:', error);
            throw new InternalServerError('Failed to fetch random questions');
        }
    },

    /**
     * Update question
     */
    async updateQuestion(db: D1Database, uuid: string, data: any): Promise<Question> {
        try {
            const existing = await this.getQuestionByUuid(db, uuid);
            if (!existing) throw new NotFoundError('Question');

            const updates: string[] = [];
            const values: any[] = [];

            const fields = ['text', 'correctOptionIndex', 'difficulty', 'category', 'explanation'];
            for (const field of fields) {
                if (data[field] !== undefined) {
                    const dbField = field === 'correctOptionIndex' ? 'correct_option_index' : field;
                    updates.push(`${dbField} = ?`);
                    values.push(field === 'options' ? JSON.stringify(data[field]) : data[field]);
                }
            }

            if (data.options) {
                updates.push('options = ?');
                values.push(JSON.stringify(data.options));
            }

            updates.push('updated_at = CURRENT_TIMESTAMP');

            const query = `UPDATE questions SET ${updates.join(', ')} WHERE uuid = ?`;
            values.push(uuid);

            const result = await db.prepare(query).bind(...values).run();
            if (!result.success) throw new InternalServerError('Failed to update question');

            return (await this.getQuestionByUuid(db, uuid))!;
        } catch (error) {
            console.error('Error in updateQuestion:', error);
            throw error instanceof NotFoundError ? error : new InternalServerError('Failed to update question');
        }
    },

    /**
     * Delete question
     */
    async deleteQuestion(db: D1Database, uuid: string): Promise<boolean> {
        try {
            const result = await db.prepare('DELETE FROM questions WHERE uuid = ?').bind(uuid).run();
            return result.success;
        } catch (error) {
            console.error('Error in deleteQuestion:', error);
            throw new InternalServerError('Failed to delete question');
        }
    }
};
