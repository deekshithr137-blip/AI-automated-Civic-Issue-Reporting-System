import os
import re
import sqlite3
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
    role TEXT NOT NULL DEFAULT 'citizen',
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
    status TEXT NOT NULL DEFAULT 'Submitted',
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
INSERT OR IGNORE INTO departments(name, description) VALUES
    ('Roads & Infrastructure', 'Roads and potholes'),
    ('Sanitation', 'Garbage and illegal dumping'),
    ('Water Supply', 'Water leakage'),
    ('Drainage', 'Drainage and sewage'),
    ('Electrical', 'Streetlights'),
    ('General Maintenance', 'Other civic issues');
"""


class SQLiteCursor:
    def __init__(self, cursor, dictionary):
        self._cursor = cursor
        self._dictionary = dictionary

    def execute(self, query, params=()):
        query = query.replace("DATE_FORMAT(created_at,'%Y-%m')", "strftime('%Y-%m',created_at)")
        query = re.sub(r"%s", "?", query)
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


def db():
    if os.getenv('DB_BACKEND', 'mysql').lower() == 'sqlite':
        path = os.getenv('SQLITE_DATABASE', 'civic_reporting.sqlite3')
        if not os.path.isabs(path):
            path = os.path.join(os.path.dirname(__file__), path)
        connection = sqlite3.connect(path)
        connection.row_factory = sqlite3.Row
        connection.execute('PRAGMA foreign_keys = ON')
        connection.executescript(SQLITE_SCHEMA)
        complaint_columns = {
            row['name'] for row in connection.execute('PRAGMA table_info(complaints)')
        }
        if 'is_archived' not in complaint_columns:
            connection.execute(
                'ALTER TABLE complaints ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0'
            )
            connection.commit()
        return SQLiteConnection(connection)
    connection = mysql.connector.connect(
        host=os.getenv('MYSQL_HOST','localhost'),
        port=int(os.getenv('MYSQL_PORT','3306')),
        user=os.getenv('MYSQL_USER','root'),
        password=os.getenv('MYSQL_PASSWORD',''),
        database=os.getenv('MYSQL_DATABASE','civic_reporting'),
    )
    cursor = connection.cursor()
    try:
        cursor.execute("SHOW COLUMNS FROM complaints LIKE 'is_archived'")
        if cursor.fetchone() is None:
            cursor.execute(
                'ALTER TABLE complaints ADD COLUMN is_archived TINYINT(1) NOT NULL DEFAULT 0'
            )
            connection.commit()
    finally:
        cursor.close()
    return connection
