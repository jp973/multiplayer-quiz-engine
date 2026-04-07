# Multiplayer Quiz Platform (Cloudflare Workers)

Real-time multiplayer quiz backend built on Cloudflare Workers with D1, Durable Objects, R2, and WebSockets. Includes a simple frontend demo for showing the room/match flow.

**Tech stack**
- Cloudflare Workers (API + routing)
- Durable Objects (real-time room state + WebSockets)
- D1 (relational DB)
- R2 (object storage for avatars/match archives - future)
- Queues/Cron (planned for tournaments/analytics)
- TypeScript + Hono

## Features Implemented
- Auth (JWT access + refresh tokens)
- Users, Questions, Rooms CRUD
- Durable Object based quiz room
- Match lifecycle engine
  - start match
  - random questions from D1
  - timer-driven question flow
  - answer validation + scoring
  - leaderboard updates
  - match completion + DB persistence
- Match + answer snapshots
  - `correct_index` and `score_awarded` stored per answer
  - `final_leaderboard` stored per match
- Simple frontend demo UI in `frontend/`

## Project Structure
```
src/
  app.ts
  index.ts
  durable/QuizRoom.ts
  routes/v1/...
  controllers/v1/...
  services/v1/...
  schemas/v1/...
  middleware/...
  utils/...
migrations/
frontend/
  index.html
  styles.css
  app.js
```

## Setup
1. Install dependencies
```bash
npm install
```

2. Run migrations (local)
```bash
npm run db:migrate:local
```

3. Start dev server
```bash
npm run dev
```

Server runs at `http://localhost:8787`.

## Auth
Access tokens are **1 day** (dev setting).

## Core API Endpoints
### Auth
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

### Rooms (admin)
- `POST /api/v1/rooms` (create room)
- `POST /api/v1/rooms/getAll`
- `GET /api/v1/rooms/:id`
- `PUT /api/v1/rooms/:id`
- `DELETE /api/v1/rooms/:id`

### Questions (admin)
- `POST /api/v1/questions`
- `POST /api/v1/questions/getAll`
- `GET /api/v1/questions/random`
- `PUT /api/v1/questions/:id`
- `DELETE /api/v1/questions/:id`

## WebSocket Room Connection
Connect:
```
ws://localhost:8787/api/v1/rooms/<roomId>/connect?token=<accessToken>
```

The server forwards the roomId into the Durable Object so it always matches the DB UUID.

## Match Flow (Server)
1. Host sends `start_match`
2. Server creates match record in D1
3. Server broadcasts `match_started`
4. Server sends questions one by one (15s timer)
5. Players submit answers
6. Server broadcasts `question_result`
7. After final question, server persists results + broadcasts `match_completed`

## WebSocket Messages
### Start match (host only)
```json
{
  "type": "start_match",
  "questionCount": 3,
  "difficulty": "easy",
  "category": "general"
}
```

### Question broadcast
```json
{
  "type": "question",
  "matchId": "uuid",
  "questionIndex": 0,
  "question": {
    "id": "uuid",
    "question_text": "...",
    "options": ["A", "B", "C", "D"]
  },
  "timeLimit": 15,
  "timeRemaining": 15000
}
```

### Submit answer
```json
{
  "type": "submit_answer",
  "questionIndex": 0,
  "selectedIndex": 2,
  "responseTimeMs": 2100
}
```

### Question result
```json
{
  "type": "question_result",
  "matchId": "uuid",
  "correctIndex": 1,
  "leaderboard": [
    { "userId": "uuid", "score": 135 }
  ]
}
```

### Match completed
```json
{
  "type": "match_completed",
  "matchId": "uuid",
  "winnerId": "uuid",
  "finalLeaderboard": [
    { "userId": "uuid", "score": 270 }
  ]
}
```

## Database Schema (Key Tables)
### `quiz_rooms`
- `uuid` (TEXT, unique)
- `title`, `host_id`, `max_players`, `status`

### `questions`
- `uuid` (TEXT, unique)
- `text`, `options`, `correct_option_index`, `difficulty`, `category`

### `matches`
- `id` (TEXT, UUID)
- `room_id` -> `quiz_rooms.uuid`
- `started_at`, `ended_at`
- `winner_id` -> `users.uuid`
- `total_questions`
- `final_leaderboard` (JSON string)

### `match_answers`
- `id` (TEXT, UUID)
- `match_id` -> `matches.id`
- `user_id` -> `users.uuid`
- `question_id` -> `questions.uuid`
- `selected_index`, `correct_index`
- `response_time_ms`, `is_correct`, `score_awarded`

## Frontend Demo
A simple single-client UI to show the flow. Open two windows for two users.

Run:
```
frontend/index.html
```

Or serve locally:
```bash
npx http-server frontend -p 5173
```

## Notes
- Use admin token for room creation.
- Use the same `roomId` for both clients.
- Make sure migrations include `0008_create_matches_and_match_answers.sql`.

