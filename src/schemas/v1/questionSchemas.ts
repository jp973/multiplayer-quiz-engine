import { z } from 'zod';
import { DIFFICULTY_LEVELS, QUESTION_CATEGORIES } from '../../utils/constant';

/**
 * Shared Search Item Schema
 */
const searchItemSchema = z.object({
    term: z.string().optional(),
    fields: z.array(z.string()).optional(),
    startsWith: z.boolean().optional(),
    endsWith: z.boolean().optional(),
});

/**
 * Shared Options Schema
 */
const optionsSchema = z.object({
    page: z.number().int().min(1).optional().default(1),
    itemsPerPage: z.number().int().min(1).optional().default(10),
    sortBy: z.array(z.string()).optional(),
    sortDesc: z.array(z.boolean()).optional(),
});

/**
 * Base Question Schema
 */
const baseQuestionSchema = z.object({
    text: z.string().min(10, 'Question text must be at least 10 characters'),
    options: z.array(z.string()).min(2, 'At least 2 options are required').max(6, 'Maximum 6 options allowed'),
    correctOptionIndex: z.number().int().min(0),
    difficulty: z.nativeEnum(DIFFICULTY_LEVELS),
    category: z.nativeEnum(QUESTION_CATEGORIES),
    explanation: z.string().optional().nullable(),
});

/**
 * Create Question Schema
 */
export const createQuestionSchema = baseQuestionSchema.refine(data => data.correctOptionIndex < data.options.length, {
    message: "correctOptionIndex must be a valid index of the options array",
    path: ["correctOptionIndex"]
});

/**
 * Update Question Schema
 */
export const updateQuestionSchema = baseQuestionSchema.partial().refine(data => {
    if (data.options && data.correctOptionIndex !== undefined) {
        return data.correctOptionIndex < data.options.length;
    }
    return true;
}, {
    message: "correctOptionIndex must be a valid index of the options array",
    path: ["correctOptionIndex"]
});

/**
 * Get All Questions Schema (Search/Filter/Sort)
 */
export const getAllQuestionsSchema = z.object({
    filters: z.object({
        difficulty: z.array(z.nativeEnum(DIFFICULTY_LEVELS)).optional(),
        category: z.array(z.nativeEnum(QUESTION_CATEGORIES)).optional(),
    }).optional(),
    search: z.array(searchItemSchema).optional(),
    options: optionsSchema.optional(),
}).optional().nullable();

/**
 * Get Random Questions Schema
 */
export const getRandomQuestionsSchema = z.object({
    count: z.string().regex(/^\d+$/).transform(Number).optional().default('10'),
    difficulty: z.nativeEnum(DIFFICULTY_LEVELS).optional(),
    category: z.nativeEnum(QUESTION_CATEGORIES).optional(),
});
