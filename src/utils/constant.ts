/**
 * User roles constants
 */
export enum USER_ROLES {
    ADMIN = 'admin',
    USER = 'user',
    SALES_PERSON = 'sales_person'
}

/**
 * Question difficulty levels
 */
export enum DIFFICULTY_LEVELS {
    EASY = 'easy',
    MEDIUM = 'medium',
    HARD = 'hard'
}

/**
 * Question categories
 */
export enum QUESTION_CATEGORIES {
    TECH = 'tech',
    SPORTS = 'sports',
    GENERAL = 'general',
    SCIENCE = 'science',
    HISTORY = 'history'
}

/**
 * Database collection names (mapping to D1 tables)
 */
export const COLLECTIONS = {
    USERS: 'users',
    REFRESH_TOKENS: 'refresh_tokens',
    ACCESS_TOKEN: 'access_tokens',
    QUESTIONS: 'questions'
};

