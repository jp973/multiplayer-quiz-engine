import { DurableObject } from 'cloudflare:workers';
import { D1PreparedStatement } from '@cloudflare/workers-types';
import { Env, RoomState, RoomPlayer } from '../utils/customTypes';
import { verifyToken } from '../modules/auth/jwt';
import { questionService } from '../services/v1/questionService';

const QUESTION_TIME_LIMIT_MS = 15_000;

interface StoredAnswer {
    selectedIndex: number;
    responseTimeMs: number;
    isCorrect: boolean;
    score: number;
}

interface LeaderboardEntry {
    userId: string;
    score: number;
}

/**
 * QuizRoom Durable Object
 * Handles real-time room state and WebSocket connections
 */
export class QuizRoom extends DurableObject<Env> {
    private roomState: RoomState;
    private sessions: Map<WebSocket, string>; // socket -> userId
    private answers: Map<number, Map<string, StoredAnswer>>;
    private currentMatchId: string | null;
    private isAcceptingAnswers: boolean;
    private matchParticipants: Set<string>;
    private scores: Map<string, number>;
    private participantJoinTimes: Map<string, number>;
    private matchStarting: boolean;
    private questionStartTime: number | null;
    private questionTimeLimitMs: number;

    constructor(ctx: DurableObjectState, env: Env) {
        super(ctx, env);
        this.sessions = new Map();
        this.answers = new Map();
        this.currentMatchId = null;
        this.isAcceptingAnswers = false;
        this.matchParticipants = new Set();
        this.scores = new Map();
        this.participantJoinTimes = new Map();
        this.matchStarting = false;
        this.questionStartTime = null;
        this.questionTimeLimitMs = QUESTION_TIME_LIMIT_MS;

        // Initial in-memory state
        this.roomState = {
            roomId: (ctx.id as { name?: string }).name ?? ctx.id.toString(),
            title: '',
            status: 'waiting',
            hostId: '',
            maxPlayers: 4,
            players: new Map(),
            currentQuestionIndex: 0,
            questions: [],
            timer: null
        };
    }

    /**
     * Handle incoming fetch requests to the Durable Object
     */
    async fetch(request: Request): Promise<Response> {
        const url = new URL(request.url);

        if (url.pathname === '/websocket') {
            return this.handleWebSocketUpgrade(request);
        }

        // Support for setting initial room data from the worker
        if (url.pathname === '/init' && request.method === 'POST') {
            const data = await request.json() as any;
            this.roomState.roomId = data.roomId || this.roomState.roomId;
            this.roomState.title = data.title || this.roomState.title;
            this.roomState.hostId = data.hostId || this.roomState.hostId;
            this.roomState.maxPlayers = data.maxPlayers || this.roomState.maxPlayers;
            return new Response(JSON.stringify({ success: true, data: this.roomState }));
        }

        // Support for updating room metadata
        if (url.pathname === '/update' && request.method === 'PATCH') {
            const data = await request.json() as any;
            this.roomState.title = data.title || this.roomState.title;
            this.roomState.maxPlayers = data.maxPlayers || this.roomState.maxPlayers;
            this.roomState.status = data.status || this.roomState.status;

            // Broadcast the change to all players if title or status changed
            if (data.title || data.status) {
                this.broadcast({
                    type: 'room_update',
                    state: {
                        title: this.roomState.title,
                        status: this.roomState.status,
                        maxPlayers: this.roomState.maxPlayers
                    }
                });
            }

            return new Response(JSON.stringify({ success: true, data: this.roomState }));
        }

        return new Response('Not Found', { status: 404 });
    }

    /**
     * Handle WebSocket upgrade and authentication
     */
    private async handleWebSocketUpgrade(request: Request): Promise<Response> {
        if (request.headers.get('Upgrade') !== 'websocket') {
            return new Response('Expected Upgrade: websocket', { status: 426 });
        }

        const url = new URL(request.url);
        const token = url.searchParams.get('token');
        const roomId = url.searchParams.get('roomId');

        if (roomId) {
            this.roomState.roomId = roomId;
        }

        if (!token) {
            return new Response('Unauthorized: Missing token', { status: 401 });
        }

        // Verify JWT
        const payload = await verifyToken(token, this.env.JWT_SECRET);
        if (!payload) {
            return new Response('Unauthorized: Invalid token', { status: 401 });
        }

        const userId = payload.user_id;
        const username = payload.username;

        // Validation: Prevent duplicate join
        if (this.roomState.players.has(userId)) {
            // Already in the room, we could either reject or close old connection
            // For now, let's reject to be safe
            // return new Response('User already in room', { status: 400 });
        }

        // Validation: Room full
        if (this.roomState.players.size >= this.roomState.maxPlayers) {
            return new Response('Room is full', { status: 403 });
        }

        // Upgrade connection
        const pair = new WebSocketPair();
        const client = (pair as any)[0];
        const server = (pair as any)[1];

        await this.handleSession(server, userId, username);

        return new Response(null, { status: 101, webSocket: client });
    }

    /**
     * Set up WebSocket session handling
     */
    private async handleSession(socket: WebSocket, userId: string, username: string) {
        socket.accept();

        // Store session
        this.sessions.set(socket, userId);

        // Add to player map (skeleton version - we'll fill more later)
        const player: RoomPlayer = {
            userId,
            username,
            socket,
            score: 0,
            joinedAt: Date.now()
        };
        this.roomState.players.set(userId, player);

        if (!this.roomState.hostId) {
            this.roomState.hostId = userId;
        }

        // Broadcast player joined
        this.broadcast({
            type: 'player_joined',
            userId: userId,
            username: username,
            totalPlayers: this.roomState.players.size
        });

        // Handle incoming messages
        socket.addEventListener('message', async (event) => {
            try {
                const data = JSON.parse(event.data as string);
                await this.handleMessage(socket, userId, data);
            } catch (e) {
                socket.send(JSON.stringify({ success: false, error: 'Malformed message' }));
            }
        });

        // Handle closure
        socket.addEventListener('close', () => {
            this.handleDisconnect(userId, socket);
        });

        socket.addEventListener('error', () => {
            socket.close();
        });
    }

    /**
     * Route internal messages
     */
    private async handleMessage(socket: WebSocket, userId: string, data: any) {
        switch (data.type) {
            case 'join':
                // Already handled by the upgrade, but could be used for re-sync
                socket.send(JSON.stringify({
                    type: 'room_state',
                    state: this.buildRoomState()
                }));
                break;
            case 'start_match':
                await this.startMatch(socket, userId, data);
                break;
            case 'submit_answer':
                await this.handleAnswer(socket, userId, data);
                break;
            default:
                socket.send(JSON.stringify({ success: false, error: 'Unknown message type' }));
        }
    }

    private async startMatch(socket: WebSocket, userId: string, data: any) {
        if (this.matchStarting) {
            this.sendError(socket, 'Match is already starting');
            return;
        }

        if (userId !== this.roomState.hostId) {
            this.sendError(socket, 'Only host can start match');
            return;
        }

        if (this.roomState.status !== 'waiting') {
            this.sendError(socket, 'Match already active or completed');
            return;
        }

        if (this.roomState.players.size < 2) {
            this.sendError(socket, 'At least 2 players required to start');
            return;
        }

        const questionCount = Number(data.questionCount);
        if (!Number.isFinite(questionCount) || questionCount <= 0) {
            this.sendError(socket, 'Invalid questionCount');
            return;
        }

        this.matchStarting = true;

        try {
            const questions = await questionService.getRandomQuestions(this.env.DB, {
                count: questionCount,
                difficulty: data.difficulty,
                category: data.category
            });

            if (questions.length < questionCount) {
                this.sendError(socket, 'Not enough questions available');
                return;
            }

            this.roomState.questions = questions;
            this.roomState.currentQuestionIndex = 0;
            this.answers.clear();
            this.isAcceptingAnswers = false;
            this.matchParticipants = new Set(this.roomState.players.keys());
            this.scores = new Map();
            this.participantJoinTimes = new Map();

            for (const [participantId, player] of this.roomState.players) {
                player.score = 0;
                this.scores.set(participantId, 0);
                this.participantJoinTimes.set(participantId, player.joinedAt);
            }

            this.currentMatchId = await this.createMatchRecord(questionCount);
            this.roomState.status = 'active';

            this.broadcast({
                type: 'match_started',
                matchId: this.currentMatchId,
                totalQuestions: questionCount
            });

            await this.sendNextQuestion();
        } catch (error) {
            console.error('Failed to start match:', error);
            this.resetMatchState();
            this.sendError(socket, 'Failed to start match');
        } finally {
            this.matchStarting = false;
        }
    }

    private async sendNextQuestion() {
        if (this.roomState.currentQuestionIndex >= this.roomState.questions.length) {
            await this.endMatch();
            return;
        }

        const questionIndex = this.roomState.currentQuestionIndex;
        const question = this.roomState.questions[questionIndex];

        this.isAcceptingAnswers = true;
        this.answers.set(questionIndex, new Map());
        this.questionStartTime = Date.now();

        this.broadcast({
            type: 'question',
            matchId: this.currentMatchId,
            questionIndex,
            question: {
                id: question.uuid,
                question_text: question.text,
                options: question.options
            },
            timeLimit: 15,
            timeRemaining: this.getTimeRemaining()
        });

        this.startQuestionTimer();
    }

    private async handleAnswer(socket: WebSocket, userId: string, data: any) {
        if (this.roomState.status !== 'active') {
            this.sendError(socket, 'Match is not active');
            return;
        }

        if (!this.isAcceptingAnswers) {
            this.sendError(socket, 'Answers are not being accepted');
            return;
        }

        const questionIndex = Number(data.questionIndex);
        if (questionIndex !== this.roomState.currentQuestionIndex) {
            this.sendError(socket, 'Question index mismatch');
            return;
        }

        if (!this.matchParticipants.has(userId)) {
            this.sendError(socket, 'User not in match');
            return;
        }

        const question = this.roomState.questions[questionIndex];
        if (!question) {
            this.sendError(socket, 'Question not found');
            return;
        }

        const selectedIndex = Number(data.selectedIndex);
        if (!Number.isFinite(selectedIndex) || selectedIndex < 0 || selectedIndex >= question.options.length) {
            this.sendError(socket, 'Invalid selectedIndex');
            return;
        }

        const responseTimeMs = Math.max(0, Math.min(Number(data.responseTimeMs), QUESTION_TIME_LIMIT_MS));
        if (!Number.isFinite(responseTimeMs)) {
            this.sendError(socket, 'Invalid responseTimeMs');
            return;
        }

        const answerMap = this.answers.get(questionIndex);
        if (!answerMap) {
            this.sendError(socket, 'Question not accepting answers');
            return;
        }

        if (answerMap.has(userId)) {
            this.sendError(socket, 'Duplicate answer');
            return;
        }

        const isCorrect = selectedIndex === question.correctOptionIndex;
        const bonus = Math.max(0, 50 - Math.floor(responseTimeMs / 100));
        const score = isCorrect ? 100 + bonus : 0;

        answerMap.set(userId, {
            selectedIndex,
            responseTimeMs,
            isCorrect,
            score
        });

        const updatedScore = (this.scores.get(userId) || 0) + score;
        this.scores.set(userId, updatedScore);

        const player = this.roomState.players.get(userId);
        if (player) {
            player.score = updatedScore;
        }

        if (this.roomState.players.size > 0 && answerMap.size >= this.roomState.players.size) {
            await this.finishQuestionEarly();
        }
    }

    private async finishQuestionEarly() {
        if (!this.isAcceptingAnswers) {
            return;
        }

        this.stopQuestionTimer();
        await this.handleQuestionTimeout();
    }

    private startQuestionTimer() {
        this.stopQuestionTimer();

        this.roomState.timer = setTimeout(() => {
            void this.handleQuestionTimeout();
        }, QUESTION_TIME_LIMIT_MS) as unknown as number;
    }

    private stopQuestionTimer() {
        if (this.roomState.timer !== null) {
            clearTimeout(this.roomState.timer);
            this.roomState.timer = null;
        }
    }

    private async handleQuestionTimeout() {
        if (this.roomState.status !== 'active') {
            return;
        }

        if (!this.isAcceptingAnswers) {
            return;
        }

        this.isAcceptingAnswers = false;
        this.stopQuestionTimer();
        this.questionStartTime = null;

        const question = this.roomState.questions[this.roomState.currentQuestionIndex];
        if (question) {
            this.broadcast({
                type: 'question_result',
                matchId: this.currentMatchId,
                correctIndex: question.correctOptionIndex,
                leaderboard: this.getLeaderboard()
            });
        }

        this.roomState.currentQuestionIndex += 1;
        await this.sendNextQuestion();
    }

    private async endMatch() {
        if (this.roomState.status !== 'active') {
            return;
        }

        this.isAcceptingAnswers = false;
        this.stopQuestionTimer();
        this.questionStartTime = null;

        this.roomState.status = 'completed';

        const leaderboard = this.getLeaderboard();
        const winnerId = leaderboard.length ? leaderboard[0].userId : null;

        try {
            await this.persistMatchResults(winnerId, leaderboard);
        } catch (error) {
            console.error('Failed to persist match results:', error);
        }

        this.broadcast({
            type: 'match_completed',
            matchId: this.currentMatchId,
            winnerId,
            finalLeaderboard: leaderboard
        });

        this.resetMatchState();
    }

    private getLeaderboard(): LeaderboardEntry[] {
        const entries: LeaderboardEntry[] = [];

        for (const [userId, score] of this.scores) {
            entries.push({ userId, score });
        }

        entries.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;

            const joinA = this.participantJoinTimes.get(a.userId) || 0;
            const joinB = this.participantJoinTimes.get(b.userId) || 0;
            return joinA - joinB;
        });

        return entries;
    }

    private async createMatchRecord(totalQuestions: number): Promise<string> {
        const matchId = crypto.randomUUID();

        const insertStatement = this.env.DB
            .prepare(`
                INSERT INTO matches (id, room_id, started_at, total_questions)
                VALUES (?, ?, CURRENT_TIMESTAMP, ?)
            `)
            .bind(matchId, this.roomState.roomId, totalQuestions);

        const updateRoomStatement = this.env.DB
            .prepare('UPDATE quiz_rooms SET status = ? WHERE uuid = ?')
            .bind('active', this.roomState.roomId);

        const [insertResult, updateResult] = await this.env.DB.batch([
            insertStatement,
            updateRoomStatement
        ]);

        if (!insertResult.success || !updateResult.success) {
            throw new Error('Failed to create match record');
        }

        return matchId;
    }

    private async persistMatchResults(winnerId: string | null, leaderboard: LeaderboardEntry[]) {
        if (this.currentMatchId === null) {
            return;
        }

        const statements: D1PreparedStatement[] = [];

        statements.push(
            this.env.DB
                .prepare(`
                    UPDATE matches
                    SET ended_at = CURRENT_TIMESTAMP,
                        winner_id = ?,
                        final_leaderboard = ?
                    WHERE id = ?
                `)
                .bind(winnerId, JSON.stringify(leaderboard), this.currentMatchId)
        );

        for (const [questionIndex, answerMap] of this.answers) {
            const question = this.roomState.questions[questionIndex];
            if (!question) continue;

            for (const [userId, answer] of answerMap) {
                statements.push(
                    this.env.DB
                        .prepare(`
                            INSERT INTO match_answers (
                                id, match_id, user_id, question_id,
                                selected_index, correct_index, response_time_ms,
                                is_correct, score_awarded
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        `)
                        .bind(
                            crypto.randomUUID(),
                            this.currentMatchId,
                            userId,
                            question.uuid,
                            answer.selectedIndex,
                            question.correctOptionIndex,
                            answer.responseTimeMs,
                            answer.isCorrect ? 1 : 0,
                            answer.score
                        )
                );
            }
        }

        for (const [userId, score] of this.scores) {
            statements.push(
                this.env.DB
                    .prepare(`
                        UPDATE users
                        SET total_score = total_score + ?, total_games = total_games + 1
                        WHERE uuid = ?
                    `)
                    .bind(score, userId)
            );
        }

        statements.push(
            this.env.DB
                .prepare('UPDATE quiz_rooms SET status = ? WHERE uuid = ?')
                .bind('completed', this.roomState.roomId)
        );

        await this.runTransaction(statements);
    }

    private async runTransaction(statements: D1PreparedStatement[]) {
        if (statements.length === 0) {
            return;
        }

        const results = await this.env.DB.batch(statements);
        const failed = results.find((result) => !result.success);

        if (failed) {
            throw new Error('Transaction failed');
        }
    }

    private handleDisconnect(userId: string, socket: WebSocket) {
        this.roomState.players.delete(userId);
        this.sessions.delete(socket);

        if (userId === this.roomState.hostId && this.roomState.players.size > 0) {
            const [newHostId] = this.roomState.players.keys();
            if (newHostId) {
                this.roomState.hostId = newHostId;
                this.broadcast({
                    type: 'host_changed',
                    hostId: newHostId
                });
            }
        }

        this.broadcast({
            type: 'player_left',
            userId: userId,
            totalPlayers: this.roomState.players.size
        });

        if (this.roomState.status === 'active' && this.roomState.players.size <= 1) {
            void this.endMatch();
        }

        if (this.roomState.players.size === 0) {
            this.cleanupEmptyRoom();
        }
    }

    private cleanupEmptyRoom() {
        this.resetMatchState();
    }

    private resetMatchState() {
        this.isAcceptingAnswers = false;
        this.stopQuestionTimer();
        this.answers.clear();
        this.matchParticipants.clear();
        this.scores.clear();
        this.participantJoinTimes.clear();
        this.currentMatchId = null;
        this.questionStartTime = null;
        this.roomState.questions = [];
        this.roomState.currentQuestionIndex = 0;
    }

    private sendError(socket: WebSocket, message: string) {
        socket.send(JSON.stringify({ type: 'error', message }));
    }

    private buildRoomState() {
        return {
            roomId: this.roomState.roomId,
            status: this.roomState.status,
            hostId: this.roomState.hostId,
            matchId: this.currentMatchId,
            currentQuestionIndex: this.roomState.currentQuestionIndex,
            timeRemaining: this.getTimeRemaining(),
            players: this.getPlayersSnapshot()
        };
    }

    private getPlayersSnapshot() {
        const players: Array<{ userId: string; username: string; score: number }> = [];
        for (const [userId, player] of this.roomState.players) {
            players.push({
                userId,
                username: player.username,
                score: player.score
            });
        }
        return players;
    }

    private getTimeRemaining(): number | null {
        if (!this.isAcceptingAnswers || this.questionStartTime === null) {
            return null;
        }

        const elapsed = Date.now() - this.questionStartTime;
        return Math.max(0, this.questionTimeLimitMs - elapsed);
    }

    /**
     * Send message to all connected players
     */
    private broadcast(message: object) {
        const payload = JSON.stringify(message);
        for (const [userId, player] of this.roomState.players) {
            try {
                player.socket.send(payload);
            } catch (e) {
                console.error(`Failed to send to user ${userId}:`, e);
            }
        }
    }
}
