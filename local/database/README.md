# Desktop SQLite schema

The application creates its own database on first use. This directory preserves the schema for this branch.

- **schema.sql** creates the tables in a new SQLite database.
- **empty.sqlite3** is a clean template created from that SQL. Copy it to a new location before use.

To rebuild a fresh template from this directory, run `sqlite3 new.sqlite3 < schema.sql` in Command Prompt. Never overwrite an existing workspace. The live database is normally in %LOCALAPPDATA%/`OSTools-Desktop`/data/batch.sqlite3.

Both tables are empty. Keep personal records, encrypted settings and authentication files outside version control.
