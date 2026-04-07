/**
 * Environment bindings type definition
 * These are injected by Cloudflare Workers runtime
 */
export interface Env {
    // D1 Database binding
    DB: D1Database;

    // R2 Storage binding
    STORAGE: R2Bucket;

    // Environment variables
    ENVIRONMENT: string;
    JWT_SECRET: string;

    // Seed credentials
    SEED_ADMIN_EMAIL: string;
    SEED_ADMIN_USERNAME: string;
    SEED_ADMIN_PASSWORD: string;

    // Durable Object bindings
    QUIZ_ROOM: DurableObjectNamespace;
}

/**
 * Global type definitions
 */
export interface ApiResponse<T = unknown> {
    isSuccess: boolean;
    status: number;
    message: string;
    data?: T;
    pagination?: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
    toastMessage?: string;
}

export interface PaginationParams {
    page: number;
    limit: number;
}

export interface PaginatedResponse<T> {
    data: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'OPTIONS';

/**
 * User entity types
 */
export interface User {
    id: number;
    uuid: string;
    email: string;
    username: string;
    password: string;
    role: string;
    avatarUrl: string | null;
    totalScore: number;
    totalGames: number;
    globalRank: number;
    createdAt: string;
    updatedAt: string;
}

/**
 * User response type (excludes password)
 */
export interface UserResponse {
    id: number;
    uuid: string;
    email: string;
    username: string;
    role: string;
    avatarUrl: string | null;
    totalScore: number;
    totalGames: number;
    globalRank: number;
    createdAt: string;
    updatedAt: string;
}

/**
 * Create user request payload
 */
export interface CreateUserRequest {
    email: string;
    password: string;
    avatarUrl?: string;
}

/**
 * Update user request payload
 */
export interface UpdateUserRequest {
    email?: string;
    password?: string;
    avatarUrl?: string;
}

/**
 * Database user row (with snake_case columns)
 */
export interface UserRow {
    id: number;
    uuid: string;
    email: string;
    username: string;
    password: string;
    role: string;
    avatar_url: string | null;
    total_score: number;
    total_games: number;
    global_rank: number;
    created_at: string;
    updated_at: string;
}

/**
 * Helper function to convert database row to User object
 */
export function userRowToUser(row: UserRow): User {
    return {
        id: row.id,
        uuid: row.uuid,
        email: row.email,
        username: row.username,
        password: row.password,
        role: row.role,
        avatarUrl: row.avatar_url,
        totalScore: row.total_score,
        totalGames: row.total_games,
        globalRank: row.global_rank,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

/**
 * Helper function to convert User to UserResponse (excludes password)
 */
export function userToResponse(user: User): UserResponse {
    return {
        id: user.id,
        uuid: user.uuid,
        email: user.email,
        username: user.username,
        role: user.role,
        avatarUrl: user.avatarUrl,
        totalScore: user.totalScore,
        totalGames: user.totalGames,
        globalRank: user.globalRank,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
    };
}

/**
 * Auth module types
 */

/**
 * JWT Payload interface for authentication tokens
 */
export interface JWTPayload {
    user_id: string;    // UUID
    username: string;
    email: string;
    role: string;
    iat: number;        // Issued at (timestamp)
    exp: number;        // Expiry (timestamp)
}

/**
 * User registration request
 */
export interface RegisterRequest {
    email: string;
    username: string;
    password: string;
}

/**
 * User login request
 */
export interface LoginRequest {
    email: string;
    password: string;
}

/**
 * Login response with access and refresh tokens
 */
export interface LoginResponse {
    accessToken: string;
    refreshToken: string;
    user: {
        id: string;
        username: string;
        email: string;
        role: string;
    };
}

/**
 * Token refresh response
 */
export interface TokenResponse {
    accessToken: string;
    refreshToken: string;
}

/**
 * Token refresh request
 */
export interface RefreshRequest {
    refreshToken: string;
}

/**
 * Logout request
 */
export interface LogoutRequest {
    refreshToken: string;
}

/**
 * Authenticated user data
 */
export interface AuthUser {
    id: string;
    uuid: string;
    email: string;
    username: string;
    totalScore: number;
    totalGames: number;
    globalRank: number;
}

/**
 * Question entity types
 */
export interface Question {
    id: number;
    uuid: string;
    text: string;
    options: string[]; // JSON array in DB
    correctOptionIndex: number;
    difficulty: string;
    category: string;
    explanation?: string | null;
    createdAt: string;
    updatedAt: string;
}

/**
 * Database question row
 */
export interface QuestionRow {
    id: number;
    uuid: string;
    text: string;
    options: string; // JSON string
    correct_option_index: number;
    difficulty: string;
    category: string;
    explanation: string | null;
    created_at: string;
    updated_at: string;
}

/**
 * Helper to convert QuestionRow to Question
 */
export function questionRowToQuestion(row: QuestionRow): Question {
    return {
        id: row.id,
        uuid: row.uuid,
        text: row.text,
        options: JSON.parse(row.options),
        correctOptionIndex: row.correct_option_index,
        difficulty: row.difficulty,
        category: row.category,
        explanation: row.explanation,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

/**
 * Room entity types
 */
export interface RoomPlayer {
    userId: string;
    username: string;
    socket: WebSocket;
    score: number;
    joinedAt: number;
}

export interface RoomState {
    roomId: string;
    title: string;
    status: 'waiting' | 'active' | 'completed';
    hostId: string;
    maxPlayers: number;
    players: Map<string, RoomPlayer>;
    currentQuestionIndex: number;
    questions: Question[];
    timer: number | null;
}

export interface CreateRoomRequest {
    title: string;
    maxPlayers: number;
}

export interface RoomRow {
    id: number;
    uuid: string;
    title: string;
    host_id: string;
    max_players: number;
    status: string;
    created_at: string;
    updated_at: string;
}

export interface RoomResponse {
    id: number;
    uuid: string;
    title: string;
    hostId: string;
    maxPlayers: number;
    status: string;
    createdAt: string;
    updatedAt: string;
}

/**
 * Helper to convert RoomRow to RoomResponse
 */
export function roomRowToResponse(row: RoomRow): RoomResponse {
    return {
        id: row.id,
        uuid: row.uuid,
        title: row.title,
        hostId: row.host_id,
        maxPlayers: row.max_players,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}
