import sqlite3
from pathlib import Path

from database.seed import seed_products

BASE_DIR = Path(__file__).resolve().parent
SCHEMA_PATH = BASE_DIR / "database" / "schema.sql"
DB_PATH = BASE_DIR / "database.db"


def init_db(db_path=None):
    db_path = db_path or DB_PATH
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")

    with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
        conn.executescript(f.read())

    seed_products(conn)
    conn.close()
    print(f"Database initialized at {db_path}")


if __name__ == "__main__":
    init_db()
