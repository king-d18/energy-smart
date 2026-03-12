from __future__ import annotations

import sqlite3
from contextlib import closing
from datetime import datetime, timezone

from app.config import DATABASE_PATH


def init_db() -> None:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(DATABASE_PATH)) as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                hour INTEGER NOT NULL,
                temperature REAL NOT NULL,
                humidity REAL NOT NULL,
                zone TEXT NOT NULL,
                predicted_demand REAL NOT NULL
            )
            """
        )
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS assistant_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                question TEXT NOT NULL,
                answer TEXT NOT NULL
            )
            """
        )
        connection.commit()


def save_prediction(
    *,
    hour: int,
    temperature: float,
    humidity: float,
    zone: str,
    predicted_demand: float,
) -> None:
    init_db()
    with closing(sqlite3.connect(DATABASE_PATH)) as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            INSERT INTO predictions (
                created_at,
                hour,
                temperature,
                humidity,
                zone,
                predicted_demand
            ) VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                datetime.now(timezone.utc).isoformat(),
                hour,
                temperature,
                humidity,
                zone,
                predicted_demand,
            ),
        )
        connection.commit()


def save_assistant_message(*, question: str, answer: str) -> None:
    init_db()
    with closing(sqlite3.connect(DATABASE_PATH)) as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            INSERT INTO assistant_messages (
                created_at,
                question,
                answer
            ) VALUES (?, ?, ?)
            """,
            (datetime.now(timezone.utc).isoformat(), question, answer),
        )
        connection.commit()
