import asyncio
from io import StringIO
from pathlib import Path
import sqlite3
import tempfile
import unittest

from database import Database, save_image_data
from import_legacy import records
from stock_export import export_stock


class DatabaseTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.db = Database(Path(tmp.name) / "data" / "test.sqlite3")
        await self.db.initialize()

    async def test_restart_edit_and_export(self):
        name = "כלב's.jpg"
        await self.db.add([dict(filename=name, thumbnail="abcd")])
        img = await self.db.get(filename=name)
        await save_image_data(self.db, name, "Dog", ["dog", "animal"], 1, "ALL", img)
        db = Database(self.db.path)
        await db.initialize()
        self.assertTrue(await db.update({"title": "Dog walking"}, image_id=str(img["_id"])))
        row = await db.get(filename=name, status="processed")
        self.assertEqual(row["thumbnail"], "abcd")
        self.assertEqual(row["keywords"], ["dog", "animal"])
        data, _, _ = await export_stock(db.images(status="processed"))
        self.assertIn(name + ",Dog walking", data.decode())

    async def test_import_rollback(self):
        await self.db.add(records(StringIO('{"_id":{"$oid":"old"},"filename":"a.jpg"}')))
        with self.assertRaises(sqlite3.IntegrityError):
            await self.db.add([dict(filename="b.jpg"), dict(filename="a.jpg")])
        self.assertIsNone(await self.db.get(filename="b.jpg"))
        self.assertEqual((await self.db.get(filename="a.jpg"))["_id"], 1)

    async def test_concurrent_fields(self):
        await self.db.add([dict(filename="cat.jpg")])
        await asyncio.gather(*(self.db.update({field: field}, filename="cat.jpg")
                               for field in ("category", "keywords", "title")))
        row = await self.db.get(filename="cat.jpg")
        for key in ("category", "keywords", "title"):
            self.assertEqual(row[key], key)

    async def test_large_batch(self):
        await self.db.add(dict(filename=f"{i}.jpg", status="processed", thumbnail="x")
                          for i in range(12000))
        await self.db.add([dict(filename="skip.jpg")])
        rows = [item async for item in self.db.images(status="processed")]
        self.assertEqual(len(rows), 12000)
        self.assertNotIn("thumbnail", rows[0])
        self.assertEqual(rows[-1]["filename"], "11999.jpg")
        self.assertEqual((await export_stock(self.db.images("processed")))[1], "application/zip")
