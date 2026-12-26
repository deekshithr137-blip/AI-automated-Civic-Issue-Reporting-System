import os
import re
import sqlite3
import threading

import mysql.connector
from dotenv import load_dotenv

load_dotenv()

SQLITE_SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    description TEXT
);
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    mobile TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'admin')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS complaints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    complaint_code TEXT UNIQUE NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL,
    image_path TEXT,
    latitude REAL,
    longitude REAL,
    address TEXT,
    confidence REAL,
    ai_mode TEXT DEFAULT 'unavailable',
    department_id INTEGER REFERENCES departments(id),
    status TEXT NOT NULL DEFAULT 'Submitted' CHECK (
        status IN ('Submitted', 'Verified', 'Assigned', 'In Progress', 'Resolved', 'Rejected')
    ),
    is_archived INTEGER NOT NULL DEFAULT 0,
    resolution_remarks TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS complaint_status_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    changed_by INTEGER REFERENCES users(id),
    old_status TEXT,
    new_status TEXT NOT NULL,
    remarks TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    complaint_id INTEGER REFERENCES complaints(id),
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti TEXT PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT,
    revoked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO departments(name, description) VALUES
    ('Roads & Infrastructure', 'Roads and potholes'),
    ('Sanitation', 'Garbage and illegal dumping'),
    ('Water Supply', 'Water leakage'),
    ('Drainage', 'Drainage and sewage'),
    ('Electrical', 'Streetlights'),
    ('General Maintenance', 'Other civic issues');
"""

_init_lock = threading.Lock()
_initialized_target = None


def db_backend():
    return os.getenv('DB_BACKEND', 'mysql').lower()


def sqlite_path():
    path = os.getenv('SQLITE_DATABASE', 'civic_reporting.sqlite3')
    if not os.path.isabs(path):
        path = os.path.join(os.path.dirname(__file__), path)
    return path


def _current_target():
    if db_backend() == 'sqlite':
        return ('sqlite', sqlite_path())
    return (
        'mysql',
        os.getenv('MYSQL_HOST', 'localhost'),
        int(os.getenv('MYSQL_PORT', '3306')),
        os.getenv('MYSQL_DATABASE', 'civic_reporting'),
    )


class SQLiteCursor:
    def __init__(self, cursor, dictionary):
        self._cursor = cursor
        self._dictionary = dictionary

    def execute(self, query, params=()):
        query = query.replace("DATE_FORMAT(created_at,'%Y-%m')", "strftime('%Y-%m',created_at)")
        query = re.sub(r'%s', '?', query)
        self._cursor.execute(query, params)
        return self

    def _row(self, row):
        if row is None:
            return None
        return dict(row) if self._dictionary else tuple(row)

    def fetchone(self):
        return self._row(self._cursor.fetchone())

    def fetchall(self):
        return [self._row(row) for row in self._cursor.fetchall()]

    def __getattr__(self, name):
        return getattr(self._cursor, name)


class SQLiteConnection:
    def __init__(self, connection):
        self._connection = connection

    def cursor(self, dictionary=False):
        return SQLiteCursor(self._connection.cursor(), dictionary)

    def __getattr__(self, name):
        return getattr(self._connection, name)


def _connect_sqlite():
    connection = sqlite3.connect(sqlite_path())
    connection.row_factory = sqlite3.Row
    connection.execute('PRAGMA foreign_keys = ON')
    return connection


def _connect_mysql():
    return mysql.connector.connect(
        host=os.getenv('MYSQL_HOST', 'localhost'),
        port=int(os.getenv('MYSQL_PORT', '3306')),
        user=os.getenv('MYSQL_USER', 'root'),
        password=os.getenv('MYSQL_PASSWORD', ''),
        database=os.getenv('MYSQL_DATABASE', 'civic_reporting'),
    )


def init_db(force=False):
    """Initialize schema and apply lightweight column migrations once per target."""
    global _initialized_target
    target = _current_target()
    with _init_lock:
        if not force and _initialized_target == target:
            return

        if db_backend() == 'sqlite':
            connection = _connect_sqlite()
            try:
                connection.executescript(SQLITE_SCHEMA)
                columns = {
                    row['name'] for row in connection.execute('PRAGMA table_info(complaints)')
                }
                if 'is_archived' not in columns:
                    connection.execute(
                        'ALTER TABLE complaints ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0'
                    )
                    connection.commit()
            finally:
                connection.close()
        else:
            connection = _connect_mysql()
            cursor = connection.cursor()
            try:
                cursor.execute("SHOW COLUMNS FROM complaints LIKE 'is_archived'")
                if cursor.fetchone() is None:
                    cursor.execute(
                        'ALTER TABLE complaints ADD COLUMN is_archived TINYINT(1) NOT NULL DEFAULT 0'
                    )
                cursor.execute(
                    'CREATE TABLE IF NOT EXISTS revoked_tokens ('
                    'jti VARCHAR(64) PRIMARY KEY,'
                    'user_id INT,'
                    'expires_at DATETIME NULL,'
                    'revoked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,'
                    'FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE)'
                )
                connection.commit()
            finally:
                cursor.close()
                connection.close()

        _initialized_target = target


def db():
    init_db()
    if db_backend() == 'sqlite':
        return SQLiteConnection(_connect_sqlite())
    return _connect_mysql()
