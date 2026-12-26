"""Import a default mongoexport JSON-lines dump. Never modify the source."""
import argparse
import asyncio
import json
from database import get_database


def records(stream):
    for line in stream:
        if line.strip():
            record = json.loads(line)
            if not isinstance(record, dict):
                raise ValueError("Expected one JSON object per line")
            yield record


async def main(path):
    db = get_database()
    await db.initialize()
    with open(path, encoding="utf-8-sig") as stream:
        count = await db.add(records(stream))
    print(f"Imported {count} records into {db.path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dump")
    asyncio.run(main(parser.parse_args().dump))
