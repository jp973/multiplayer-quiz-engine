/**
 * OpenAPI 3.0 Specification for Cloudflare Workers CRUD API
 */

export const openApiSpec = {
    openapi: '3.0.0',
    info: {
        title: 'Cloudflare Workers CRUD API',
        version: '1.0.0',
        description: 'User management API built with Cloudflare Workers, D1 database, and R2 storage',
        contact: {
            name: 'API Support',
            email: 'support@example.com',
        },
    },
    servers: [
        {
            url: 'http://localhost:8787',
            description: 'Local development server',
        },
        {
            url: 'https://cloudflare-crud-api.workers.dev',
            description: 'Production server',
        },
    ],
    tags: [
        {
            name: 'Health',
            description: 'Health check and monitoring endpoints',
        },
        {
            name: 'Authentication',
            description: 'User registration, login, and session management',
        },
        {
            name: 'Users',
            description: 'User management operations',
        },
        {
            name: 'Questions',
            description: 'Game questions management',
        },
        {
            name: 'Rooms',
            description: 'Real-time quiz room management',
        },
    ],
    paths: {
        '/api/v1/ping': {
            get: {
                tags: ['Health'],
                summary: 'Ping endpoint',
                description: 'Simple health check to verify API is running',
                responses: {
                    '200': {
                        description: 'Successful response',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/ApiResponse',
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/version': {
            get: {
                tags: ['Health'],
                summary: 'Get API version',
                description: 'Returns the current version of the API',
                responses: {
                    '200': {
                        description: 'Successful response',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/ApiResponse',
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/health': {
            get: {
                tags: ['Health'],
                summary: 'Detailed health check',
                description: 'Returns detailed health status of API and its services',
                responses: {
                    '200': {
                        description: 'Health check completed',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/ApiResponse',
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/auth/register': {
            post: {
                tags: ['Authentication'],
                summary: 'Register a new user',
                description: 'Create a new account and receive initial authentication tokens',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/RegisterRequest' },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'User registered successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        { $ref: '#/components/schemas/LoginResponse' }
                                    ]
                                },
                            },
                        },
                    },
                    '409': {
                        description: 'Email or username already exists',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/auth/login': {
            post: {
                tags: ['Authentication'],
                summary: 'User login',
                description: 'Authenticate with email and password to receive access and refresh tokens',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/LoginRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Login successful',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        { $ref: '#/components/schemas/LoginResponse' }
                                    ]
                                },
                            },
                        },
                    },
                    '401': {
                        description: 'Invalid credentials',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/auth/refresh': {
            post: {
                tags: ['Authentication'],
                summary: 'Refresh access token',
                description: 'Exchange a refresh token for a new access and refresh token pair (Rotation)',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['refreshToken'],
                                properties: {
                                    refreshToken: { type: 'string' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    '200': {
                        description: 'Tokens refreshed successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        { $ref: '#/components/schemas/TokenResponse' }
                                    ]
                                }
                            }
                        }
                    },
                    '401': {
                        description: 'Invalid or expired refresh token',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' }
                            }
                        }
                    }
                }
            }
        },
        '/api/v1/auth/logout': {
            post: {
                tags: ['Authentication'],
                summary: 'User logout',
                description: 'Invalidate the refresh token to end the session',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['refreshToken'],
                                properties: {
                                    refreshToken: { type: 'string' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    '200': {
                        description: 'Logged out successfully',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ApiResponse' }
                            }
                        }
                    }
                }
            }
        },
        '/api/v1/auth/me': {
            get: {
                tags: ['Authentication'],
                summary: 'Get current user',
                description: 'Retrieve the profile of the currently authenticated user using access token',
                security: [{ bearerAuth: [] }],
                responses: {
                    '200': {
                        description: 'Profile retrieved successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: { $ref: '#/components/schemas/UserResponse' },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                    '401': {
                        description: 'Unauthorized',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/users': {
            get: {
                tags: ['Users'],
                summary: 'Get all users',
                description: 'Retrieve a list of all users',
                security: [{ bearerAuth: [] }],
                responses: {
                    '200': {
                        description: 'Users retrieved successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: {
                                                    type: 'array',
                                                    items: { $ref: '#/components/schemas/UserResponse' },
                                                },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                    '500': {
                        description: 'Internal server error',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
            post: {
                tags: ['Users'],
                summary: 'Create a new user',
                description: 'Create a new user with basic details',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/CreateUserRequest' },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'User created successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: { $ref: '#/components/schemas/UserResponse' },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                    '400': {
                        description: 'Invalid request data',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                    '409': {
                        description: 'User already exists',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/users/{id}': {
            get: {
                tags: ['Users'],
                summary: 'Get user by ID',
                description: 'Retrieve a specific user by their ID',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        schema: { type: 'integer' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'User retrieved successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: { $ref: '#/components/schemas/UserResponse' },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                    '404': {
                        description: 'User not found',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ErrorResponse' },
                            },
                        },
                    },
                },
            },
            put: {
                tags: ['Users'],
                summary: 'Update a user',
                description: 'Update user information',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        schema: { type: 'integer' },
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/UpdateUserRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'User updated successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: { $ref: '#/components/schemas/UserResponse' },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                },
            },
            delete: {
                tags: ['Users'],
                summary: 'Delete a user',
                description: 'Delete a user and their associated metadata',
                security: [{ bearerAuth: [] }],
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        schema: { type: 'integer' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'User deleted successfully',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ApiResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/questions': {
            post: {
                tags: ['Questions'],
                summary: 'Create a new question',
                description: 'Create a new game question (Admin only)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/CreateQuestionRequest' },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'Question created successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: { $ref: '#/components/schemas/QuestionResponse' },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/questions/getAll': {
            post: {
                tags: ['Questions'],
                summary: 'Get all questions',
                description: 'Retrieve questions using optional complex filters, search, and pagination (Admin only)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: false,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/QuestionSearchRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Questions retrieved successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        status: { type: 'integer', example: 200 },
                                        message: { type: 'string', example: 'Questions retrieved successfully' },
                                        data: {
                                            type: 'object',
                                            properties: {
                                                totalCount: { type: 'integer' },
                                                tableData: {
                                                    type: 'array',
                                                    items: { $ref: '#/components/schemas/QuestionResponse' },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/questions/random': {
            get: {
                tags: ['Questions'],
                summary: 'Get random questions',
                description: 'Fetch random questions for gameplay based on difficulty/category',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'count', in: 'query', schema: { type: 'integer', default: 10 } },
                    { name: 'difficulty', in: 'query', schema: { type: 'string', enum: ['easy', 'medium', 'hard'] } },
                    { name: 'category', in: 'query', schema: { type: 'string' } },
                ],
                responses: {
                    '200': {
                        description: 'Random questions retrieved successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: {
                                                    type: 'array',
                                                    items: { $ref: '#/components/schemas/QuestionResponse' },
                                                },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/questions/{id}': {
            put: {
                tags: ['Questions'],
                summary: 'Update a question',
                description: 'Modify an existing question by its identifier (Admin only)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/UpdateQuestionRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Question updated successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: { $ref: '#/components/schemas/QuestionResponse' },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                },
            },
            delete: {
                tags: ['Questions'],
                summary: 'Delete a question',
                description: 'Permanently remove a question (Admin only)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                ],
                responses: {
                    '200': {
                        description: 'Question deleted successfully',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ApiResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/rooms': {
            post: {
                tags: ['Rooms'],
                summary: 'Create a quiz room',
                description: 'Initialize a new real-time quiz room (Admin only)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/CreateRoomRequest' },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'Room created successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: { $ref: '#/components/schemas/RoomResponse' },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/rooms/getAll': {
            post: {
                tags: ['Rooms'],
                summary: 'Get all rooms',
                description: 'Retrieve rooms using optional complex filters, search, and pagination (Admin only)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: false,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/GetAllRoomsRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Rooms retrieved successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        status: { type: 'integer', example: 200 },
                                        message: { type: 'string', example: 'Rooms retrieved successfully' },
                                        data: {
                                            type: 'object',
                                            properties: {
                                                totalCount: { type: 'integer' },
                                                tableData: {
                                                    type: 'array',
                                                    items: { $ref: '#/components/schemas/RoomResponse' },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/rooms/{id}': {
            get: {
                tags: ['Rooms'],
                summary: 'Get room by ID',
                description: 'Retrieve a specific quiz room by its UUID',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                ],
                responses: {
                    '200': {
                        description: 'Room details retrieved successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: { $ref: '#/components/schemas/RoomResponse' },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                },
            },
            put: {
                tags: ['Rooms'],
                summary: 'Update room',
                description: 'Modify room metadata like title or max players (Admin only)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/UpdateRoomRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Room updated successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/ApiResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                data: { $ref: '#/components/schemas/RoomResponse' },
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                },
            },
            delete: {
                tags: ['Rooms'],
                summary: 'Delete room',
                description: 'Remove a room permanently (Admin only)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                ],
                responses: {
                    '200': {
                        description: 'Room deleted successfully',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ApiResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/rooms/{id}/connect': {
            get: {
                tags: ['Rooms'],
                summary: 'Connect to room WebSocket',
                description: 'Upgrade to a WebSocket connection for real-time room communication. Requires a token query parameter.',
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                    { name: 'token', in: 'query', required: true, schema: { type: 'string' }, description: 'JWT authentication token' },
                ],
                responses: {
                    '101': {
                        description: 'Switching Protocols to WebSocket',
                    },
                    '401': {
                        description: 'Unauthorized',
                    },
                },
            },
        },
    },
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
            },
        },
        schemas: {
            ApiResponse: {
                type: 'object',
                properties: {
                    isSuccess: { type: 'boolean', example: true },
                    status: { type: 'integer', example: 200 },
                    message: { type: 'string', example: 'Operation successful' },
                    data: { type: 'object' },
                },
            },
            ErrorResponse: {
                type: 'object',
                properties: {
                    isSuccess: { type: 'boolean', example: false },
                    status: { type: 'integer', example: 500 },
                    message: { type: 'string', example: 'An error occurred' },
                },
            },
            PaginatedResponse: {
                allOf: [
                    { $ref: '#/components/schemas/ApiResponse' },
                    {
                        type: 'object',
                        properties: {
                            pagination: {
                                type: 'object',
                                properties: {
                                    page: { type: 'integer' },
                                    limit: { type: 'integer' },
                                    total: { type: 'integer' },
                                    totalPages: { type: 'integer' },
                                },
                            },
                        },
                    },
                ],
            },
            UserResponse: {
                type: 'object',
                properties: {
                    id: { type: 'integer', example: 1 },
                    uuid: { type: 'string', example: '550e8400-e29b-41d4-a716-446655440000' },
                    email: { type: 'string', format: 'email', example: 'user@example.com' },
                    username: { type: 'string', example: 'johndoe' },
                    role: { type: 'string', example: 'user' },
                    totalScore: { type: 'integer', example: 0 },
                    totalGames: { type: 'integer', example: 0 },
                    globalRank: { type: 'integer', example: 0 },
                    createdAt: { type: 'string', format: 'date-time' },
                    updatedAt: { type: 'string', format: 'date-time' },
                },
            },
            QuestionResponse: {
                type: 'object',
                properties: {
                    id: { type: 'integer' },
                    uuid: { type: 'string' },
                    text: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctOptionIndex: { type: 'integer' },
                    difficulty: { type: 'string' },
                    category: { type: 'string' },
                    explanation: { type: 'string', nullable: true },
                    createdAt: { type: 'string', format: 'date-time' },
                    updatedAt: { type: 'string', format: 'date-time' },
                },
            },
            RegisterRequest: {
                type: 'object',
                required: ['email', 'username', 'password'],
                properties: {
                    email: { type: 'string', format: 'email', example: 'user@example.com' },
                    username: { type: 'string', example: 'johndoe' },
                    password: { type: 'string', minLength: 8, example: 'SecurePass123' },
                },
            },
            LoginRequest: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: { type: 'string', format: 'email', example: 'admin@example.com' },
                    password: { type: 'string', example: 'Admin@123' },
                },
            },
            LoginResponse: {
                type: 'object',
                properties: {
                    accessToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiJ9...' },
                    refreshToken: { type: 'string' },
                    user: {
                        type: 'object',
                        properties: {
                            id: { type: 'string', example: '550e8400-e29b-41d4-a716-446655440000' },
                            username: { type: 'string' },
                            email: { type: 'string' },
                            role: { type: 'string' },
                        },
                    },
                },
            },
            TokenResponse: {
                type: 'object',
                properties: {
                    accessToken: { type: 'string' },
                    refreshToken: { type: 'string' },
                }
            },
            CreateUserRequest: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string' },
                },
            },
            UpdateUserRequest: {
                type: 'object',
                minProperties: 1,
                properties: {
                    email: { type: 'string', format: 'email' },
                    username: { type: 'string' },
                    password: { type: 'string' },
                },
            },
            CreateQuestionRequest: {
                type: 'object',
                required: ['text', 'options', 'correctOptionIndex', 'difficulty', 'category'],
                properties: {
                    text: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' }, minItems: 2 },
                    correctOptionIndex: { type: 'integer' },
                    difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
                    category: { type: 'string' },
                    explanation: { type: 'string' },
                },
                example: {
                    text: 'Which language is primarily used for building backend applications with Node.js?',
                    options: ['Python', 'Java', 'JavaScript', 'C#'],
                    correctOptionIndex: 2,
                    difficulty: 'easy',
                    category: 'tech',
                    explanation: 'Node.js uses JavaScript to build backend applications.',
                },
            },
            UpdateQuestionRequest: {
                type: 'object',
                minProperties: 1,
                properties: {
                    text: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctOptionIndex: { type: 'integer' },
                    difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
                    category: { type: 'string' },
                    explanation: { type: 'string' },
                },
            },
            QuestionSearchRequest: {
                type: 'object',
                properties: {
                    filters: {
                        type: 'object',
                        properties: {
                            difficulty: { type: 'array', items: { type: 'string' } },
                            category: { type: 'array', items: { type: 'string' } },
                        },
                    },
                    search: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                term: { type: 'string' },
                                fields: { type: 'array', items: { type: 'string' } },
                                startsWith: { type: 'boolean' },
                                endsWith: { type: 'boolean' },
                            },
                        },
                    },
                    options: {
                        type: 'object',
                        properties: {
                            page: { type: 'integer', default: 1 },
                            itemsPerPage: { type: 'integer', default: 10 },
                            sortBy: { type: 'array', items: { type: 'string' } },
                            sortDesc: { type: 'array', items: { type: 'boolean' } },
                        },
                    },
                },
            },
            CreateRoomRequest: {
                type: 'object',
                required: ['title', 'maxPlayers'],
                properties: {
                    title: { type: 'string', example: 'General Knowledge Quiz' },
                    maxPlayers: { type: 'integer', minimum: 2, maximum: 10, default: 4 },
                },
            },
            UpdateRoomRequest: {
                type: 'object',
                minProperties: 1,
                properties: {
                    title: { type: 'string' },
                    maxPlayers: { type: 'integer' },
                    status: { type: 'string', enum: ['waiting', 'active', 'completed'] },
                },
            },
            GetAllRoomsRequest: {
                type: 'object',
                properties: {
                    filters: {
                        type: 'object',
                        properties: {
                            status: { type: 'array', items: { type: 'string' } },
                            hostId: { type: 'array', items: { type: 'string' } },
                        },
                    },
                    search: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                term: { type: 'string' },
                                fields: { type: 'array', items: { type: 'string' } },
                                startsWith: { type: 'boolean' },
                                endsWith: { type: 'boolean' },
                            },
                        },
                    },
                    options: {
                        type: 'object',
                        properties: {
                            page: { type: 'integer', default: 1 },
                            itemsPerPage: { type: 'integer', default: 10 },
                            sortBy: { type: 'array', items: { type: 'string' } },
                            sortDesc: { type: 'array', items: { type: 'boolean' } },
                        },
                    },
                },
            },
            RoomResponse: {
                type: 'object',
                properties: {
                    id: { type: 'integer' },
                    uuid: { type: 'string' },
                    title: { type: 'string' },
                    hostId: { type: 'string' },
                    maxPlayers: { type: 'integer' },
                    status: { type: 'string' },
                    createdAt: { type: 'string', format: 'date-time' },
                    updatedAt: { type: 'string', format: 'date-time' },
                },
            },
        },
    },
};
