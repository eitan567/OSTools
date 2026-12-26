"""Build Adobe Stock metadata files without sharing temporary paths."""
import csv
from io import BytesIO, StringIO
from zipfile import ZipFile, ZIP_DEFLATED

MAX_BYTES = 1_000_000
MAX_LINES = 5_000  # Include the header.


def _row(values):
    out = StringIO(newline="")
    csv.writer(out).writerow(values)
    return out.getvalue().encode("utf-8")


def _field(value):
    if isinstance(value, (list, tuple)):
        value = ", ".join(map(str, value))
    return " ".join(str(value if value is not None else "").splitlines())


async def export_stock(cursor):
    columns = ("Filename", "Title", "Keywords", "Category", "Releases")
    header = _row(columns)
    part = bytearray(header)
    lines = 1
    output = BytesIO()
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        number = 1
        async for image in cursor:
            row = _row(_field(image.get(key.lower())) for key in columns)
            if len(header) + len(row) > MAX_BYTES:
                raise ValueError("One metadata record exceeds the CSV size limit")
            if lines >= MAX_LINES or len(part) + len(row) > MAX_BYTES:
                archive.writestr(f"output_data_{number:03}.csv", bytes(part))
                number += 1
                part = bytearray(header)
                lines = 1
            part.extend(row)
            lines += 1
        if number == 1:
            return bytes(part), "text/csv", "output_data.csv"
        archive.writestr(f"output_data_{number:03}.csv", bytes(part))
    return output.getvalue(), "application/zip", "output_data.zip"
