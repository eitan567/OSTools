# Local storage

Start the backend normally with Python 3.10+ and SQLite support. The first
startup creates `backend/data/stock_images.sqlite3` automatically. No database
service or extra Python driver is needed. To change the path, set
`OSTOOLS_DB_PATH` to an absolute local filename outside the public uploaded
images folder. Keep the database off shared or synchronized filesystems.

The database contains metadata and thumbnails. The image files stay under
`uploaded_images`. Stop the app before backing up or restoring both together.
Uploads append to the library. A duplicate filename rejects the batch.
CSV export now covers all processed records in the library.

## Optional migration from the old local database

Existing MongoDB records are not copied automatically. Before using the new
version, stop the old app and back up the old database and image folders.
With MongoDB Database Tools available, run from backend in PowerShell:

```powershell
mongoexport --db stock_images --collection images --out "$env:TEMP/ostools-legacy.jsonl"
python import_legacy.py "$env:TEMP/ostools-legacy.jsonl"
```

Use a new private dump path. The importer reads JSON Lines and assigns fresh
numeric IDs. It does not move files, delete the source or overwrite records.
Any name conflict or malformed record rolls the import back. Keep the original
image directory in place. Verify the image count and previews before retiring
the old database. Do not commit the dump.

Run `python -m unittest test_database test_stock_export` from backend.
