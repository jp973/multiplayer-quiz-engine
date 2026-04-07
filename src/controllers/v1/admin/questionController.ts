import { Context } from 'hono';
import { Env } from '../../../utils/customTypes';
import { questionService } from '../../../services/v1/questionService';
import { successResponse, errorResponse } from '../../../utils/response';
import { getAllQuestionsSchema } from '../../../schemas/v1/questionSchemas';

/**
 * Question Controller
 */
export const questionController = {
    /**
     * Create a new question
     */
    async create(c: Context<{ Bindings: Env }>) {
        try {
            const body = await c.req.json();
            const question = await questionService.createQuestion(c.env.DB, body);

            return c.json(successResponse({
                data: question,
                message: 'Question created successfully',
                status: 201
            }), 201);
        } catch (error) {
            console.error('Controller error in create question:', error);
            return c.json(errorResponse({
                message: 'Failed to create question',
                error: error instanceof Error ? error.message : 'Unknown error'
            }), 500);
        }
    },

    /**
     * Search questions with filters
     */
    async search(c: Context<{ Bindings: Env }>) {
        try {
            // Handle optional body for GET-like behavior
            let body = {};
            try {
                body = await c.req.json();
            } catch (e) {
                // Empty body is valid for "get all"
            }

            if (Object.keys(body).length > 0) {
                const validation = getAllQuestionsSchema!.safeParse(body);
                if (!validation.success) {
                    return c.json(errorResponse({
                        message: 'Invalid request data',
                        error: JSON.stringify(validation.error.format())
                    }), 400);
                }
            }

            const result = await questionService.getQuestions(c.env.DB, body);


            return c.json({
                status: 200,
                message: 'Questions retrieved successfully',
                data: {
                    totalCount: result.pagination.total,
                    tableData: result.data
                }
            });
        } catch (error) {
            console.error('Controller error in search questions:', error);
            return c.json(errorResponse({
                message: 'Failed to fetch questions',
                error: error instanceof Error ? error.message : 'Unknown error'
            }), 500);
        }
    },

    /**
     * Get random questions for game
     */
    async getRandom(c: Context<{ Bindings: Env }>) {
        try {
            const filters = {
                count: c.req.query('count'),
                difficulty: c.req.query('difficulty'),
                category: c.req.query('category')
            };
            const questions = await questionService.getRandomQuestions(c.env.DB, filters);

            return c.json(successResponse({
                data: questions,
                message: 'Random questions retrieved successfully'
            }));
        } catch (error) {
            console.error('Controller error in getRandom questions:', error);
            return c.json(errorResponse({
                message: 'Failed to fetch random questions',
                error: error instanceof Error ? error.message : 'Unknown error'
            }), 500);
        }
    },

    /**
     * Update question
     */
    async update(c: Context<{ Bindings: Env }>) {
        try {
            const uuid = c.req.param('id');
            const body = await c.req.json();
            const question = await questionService.updateQuestion(c.env.DB, uuid, body);

            return c.json(successResponse({
                data: question,
                message: 'Question updated successfully'
            }));
        } catch (error: any) {
            console.error('Controller error in update question:', error);
            const status = error.name === 'NotFoundError' ? 404 : 500;
            return c.json(errorResponse({
                message: 'Failed to update question',
                status,
                error: error instanceof Error ? error.message : 'Unknown error'
            }), status);
        }
    },

    /**
     * Delete question
     */
    async delete(c: Context<{ Bindings: Env }>) {
        try {
            const uuid = c.req.param('id');
            await questionService.deleteQuestion(c.env.DB, uuid);

            return c.json(successResponse({
                message: 'Question deleted successfully'
            }));
        } catch (error) {
            console.error('Controller error in delete question:', error);
            return c.json(errorResponse({
                message: 'Failed to delete question',
                error: error instanceof Error ? error.message : 'Unknown error'
            }), 500);
        }
    }
};
