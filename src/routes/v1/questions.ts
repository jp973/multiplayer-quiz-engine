import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { Env } from '../../utils/customTypes';
import {
    createQuestionSchema,
    updateQuestionSchema,
    getRandomQuestionsSchema
} from '../../schemas/v1/questionSchemas';
import { questionController } from '../../controllers/v1/admin/questionController';
import { adminAuthenticator, adminOrUser } from '../../middleware/authenticator';

const questions = new Hono<{ Bindings: Env }>();

/**
 * 1. Create Question (Admin Only)
 */
questions.post('/', adminAuthenticator, zValidator('json', createQuestionSchema), questionController.create);

/**
 * 2. Search Questions (Admin or User)
 * Using POST to accept complex filter objects as requested
 */
questions.post('/getAll', adminOrUser, questionController.search);

/**
 * 3. Get Random Questions (Authenticated)
 */
questions.get('/random', adminOrUser, zValidator('query', getRandomQuestionsSchema), questionController.getRandom);

/**
 * 4. Update Question (Admin Only)
 */
questions.put('/:id', adminOrUser, zValidator('json', updateQuestionSchema), questionController.update);

/**
 * 5. Delete Question (Admin Only)
 */
questions.delete('/:id', adminAuthenticator, questionController.delete);

export default questions;
