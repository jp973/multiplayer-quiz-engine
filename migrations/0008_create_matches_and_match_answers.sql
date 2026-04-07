-- Migration 0008: Create matches and match_answers tables

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  started_at TIMESTAMP NOT NULL,
  ended_at TIMESTAMP,
  winner_id TEXT,
  total_questions INTEGER,
  final_leaderboard TEXT,
  FOREIGN KEY (room_id) REFERENCES quiz_rooms(uuid),
  FOREIGN KEY (winner_id) REFERENCES users(uuid)
);

CREATE INDEX IF NOT EXISTS idx_matches_room_id ON matches(room_id);
CREATE INDEX IF NOT EXISTS idx_matches_winner_id ON matches(winner_id);

CREATE TABLE IF NOT EXISTS match_answers (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  selected_index INTEGER NOT NULL,
  correct_index INTEGER NOT NULL,
  response_time_ms INTEGER NOT NULL,
  is_correct INTEGER NOT NULL, -- 0 or 1
  score_awarded INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (match_id) REFERENCES matches(id),
  FOREIGN KEY (user_id) REFERENCES users(uuid),
  FOREIGN KEY (question_id) REFERENCES questions(uuid)
);

CREATE INDEX IF NOT EXISTS idx_match_answers_match_id ON match_answers(match_id);
CREATE INDEX IF NOT EXISTS idx_match_answers_user_id ON match_answers(user_id);
