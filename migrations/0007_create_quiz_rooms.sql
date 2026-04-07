-- Migration: Create quiz_rooms table
CREATE TABLE IF NOT EXISTS quiz_rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    host_id TEXT NOT NULL,
    max_players INTEGER NOT NULL DEFAULT 4,
    status TEXT NOT NULL DEFAULT 'waiting',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (host_id) REFERENCES users(uuid)
);

CREATE INDEX idx_quiz_rooms_uuid ON quiz_rooms(uuid);
CREATE INDEX idx_quiz_rooms_host ON quiz_rooms(host_id);
CREATE INDEX idx_quiz_rooms_status ON quiz_rooms(status);
