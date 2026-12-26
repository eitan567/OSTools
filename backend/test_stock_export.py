import csv
import unittest
from io import BytesIO, StringIO
from zipfile import ZipFile

from stock_export import export_stock


async def records(count, title):
    for i in range(count):
        yield dict(filename=f"{i}.jpg", title=title, keywords=["dog", "pet"], category=1)


class ExportTests(unittest.IsolatedAsyncioTestCase):
    async def check_batch(self, count, title, expected_parts):
        data, mime, filename = await export_stock(records(count, title))
        if expected_parts == 1:
            self.assertEqual((mime, filename), ("text/csv", "output_data.csv"))
            parts = [data]
        else:
            self.assertEqual((mime, filename), ("application/zip", "output_data.zip"))
            with ZipFile(BytesIO(data)) as archive:
                parts = [archive.read(name) for name in archive.namelist()]
        self.assertEqual(len(parts), expected_parts)
        seen = []
        for part in parts:
            self.assertLessEqual(len(part), 1_000_000)
            rows = list(csv.reader(StringIO(part.decode("utf-8"))))
            self.assertLessEqual(len(rows), 5000)
            self.assertEqual(rows[0], ["Filename", "Title", "Keywords", "Category", "Releases"])
            for row in rows[1:]:
                self.assertEqual(row[1:], [title, "dog, pet", "1", ""])
                seen.append(row[0])
        self.assertEqual(seen, [f"{i}.jpg" for i in range(count)])

    async def test_empty(self):
        await self.check_batch(0, "", 1)

    async def test_single(self):
        await self.check_batch(1001, 'Dog, "Max"', 1)

    async def test_line_limit(self):
        await self.check_batch(4999, "Dog", 1)
        await self.check_batch(5000, "Dog", 2)
        await self.check_batch(12000, "Dog", 3)

    async def test_byte_limit(self):
        await self.check_batch(4800, "犬" * 70, 2)

    async def test_oversize(self):
        with self.assertRaises(ValueError):
            await export_stock(records(1, "a" * 1_000_000))
