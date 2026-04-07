import { Hono } from 'hono';
import { Env } from '../utils/customTypes';
import usersRouter from './v1/users';
import authRouter from './v1/auth';
import healthRouter from './v1/health';
import questionsRouter from './v1/questions';
import roomsRouter from './v1/rooms';

const routes = new Hono<{ Bindings: Env }>();

// Health check routes
routes.route('/', healthRouter);

// Authentication routes
routes.route('/auth', authRouter);

// User routes
routes.route('/users', usersRouter);

// Question routes
routes.route('/questions', questionsRouter);

// Room routes
routes.route('/rooms', roomsRouter);

export default routes;
