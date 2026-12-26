"""Local OSTools storage. Each operation owns and closes its connection."""
import asyncio
import json
import os
from contextlib import closing
from pathlib import Path
import sqlite3

DEFAULT_PATH = Path(__file__).resolve().parent / "data" / "stock_images.sqlite3"


class Database:
    def __init__(self, path):
        self.path = Path(path)

    def _run(self, operation, *args):
        with closing(sqlite3.connect(self.path, timeout=15)) as conn, conn:
            conn.row_factory = sqlite3.Row
            return operation(conn, *args)

    async def run(self, operation, *args):
        return await asyncio.to_thread(self._run, operation, *args)

    async def initialize(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        def create(conn):
            conn.execute("""CREATE TABLE IF NOT EXISTS images (
                id INTEGER PRIMARY KEY,
                filename TEXT NOT NULL UNIQUE,
                status TEXT NOT NULL,
                thumbnail TEXT,
                metadata TEXT NOT NULL
            )""")
            conn.execute("CREATE INDEX IF NOT EXISTS by_status ON images(status, id)")
        await self.run(create)

    @staticmethod
    def insert_rows(conn, records):
        count = 0
        for record in records:
            data = dict(record)
            data.pop("_id", None)
            name = data.pop("filename")
            if not isinstance(name, str) or not name:
                raise ValueError("Missing filename")
            conn.execute(
                "INSERT INTO images(filename,status,thumbnail,metadata) VALUES(?,?,?,?)",
                (name, data.pop("status", "not processed"), data.pop("thumbnail", None),
                 json.dumps(data, ensure_ascii=False)))
            count += 1
        return count

    async def add(self, records):
        return await self.run(self.insert_rows, records)

    @staticmethod
    def _image(row):
        data = json.loads(row["metadata"])
        data.update(_id=row["id"], filename=row["filename"], status=row["status"])
        if "thumbnail" in row.keys() and row["thumbnail"] is not None:
            data["thumbnail"] = row["thumbnail"]
        return data

    async def get(self, *, filename=None, image_id=None, status=None):
        def read(conn):
            if image_id is not None:
                row = conn.execute("SELECT * FROM images WHERE id=?", (image_id,)).fetchone()
            else:
                row = conn.execute("SELECT * FROM images WHERE filename=?", (filename,)).fetchone()
            if row and (status is None or row["status"] == status):
                return self._image(row)
        return await self.run(read)

    async def update(self, changes, *, filename=None, image_id=None):
        def write(conn):
            conn.execute("BEGIN IMMEDIATE")
            if image_id is not None:
                row = conn.execute("SELECT id,status,metadata FROM images WHERE id=?", (image_id,)).fetchone()
            else:
                row = conn.execute("SELECT id,status,metadata FROM images WHERE filename=?", (filename,)).fetchone()
            if not row:
                return False
            data = json.loads(row["metadata"])
            data.update(changes)
            status = data.pop("status", row["status"])
            conn.execute("UPDATE images SET status=?, metadata=? WHERE id=?",
                         (status, json.dumps(data, ensure_ascii=False), row["id"]))
            return True
        return await self.run(write)

    async def images(self, status=None):
        def page(conn, after):
            sql = "SELECT id,filename,status,metadata FROM images WHERE id>?"
            args = [after]
            if status is not None:
                sql += " AND status=?"
                args.append(status)
            return [self._image(row) for row in conn.execute(sql + " ORDER BY id LIMIT 500", args)]
        after = 0
        while rows := await self.run(page, after):
            after = rows[-1]["_id"]
            for image in rows:
                yield image


def get_database():
    return Database(os.environ.get("OSTOOLS_DB_PATH") or DEFAULT_PATH)


async def save_image_data(db, filename, title, keywords, category, type, image_data):
    fields = {"title": title, "keywords": keywords, "category": category}
    if type.lower() in fields:
        fields = {type.lower(): fields[type.lower()]}
    merged = {**(image_data or {}), **fields}
    complete = all(merged.get(key) for key in ("title", "keywords", "category"))
    fields.update(status="processed" if complete else "not processed",
                  checkStatus="not checked", checkReason="no reason yet")
    if not await db.update(fields, filename=filename):
        raise ValueError("Image not found")
