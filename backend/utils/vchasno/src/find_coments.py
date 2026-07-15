import asyncio
import json
import time
import httpx
from loguru import logger
from datetime import datetime, timedelta
from urllib.parse import quote
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from backend.database import db_helper
from backend.models.documents import Doc, DocComment

API_HOST = "https://vchasno.ua"
API_TOKEN = ""

PROXY_LOGIN = ""
PROXY_PASSWORD = ""
PROXY_HOST = "proxy:3128"
PROXY_URL = f"http://{PROXY_LOGIN}:{quote(PROXY_PASSWORD, safe='')}@{PROXY_HOST}"

HEADERS = {"Authorization": API_TOKEN}

CONNECT_TIMEOUT = 60
READ_TIMEOUT = 60
SLEEP_BETWEEN_PAGES = 0.2
LIMIT = 200


async def fetch_all_comments(
    client: httpx.AsyncClient, period: tuple, limit: int = 200
):
    url = f"{API_HOST}/api/v2/documents/comments"
    cursor = None

    while True:
        params = {
            "date_from": period[0],
            "date_to": period[1],
            "limit": limit,
        }
        if cursor:
            params["cursor"] = cursor

        try:
            resp = await client.get(
                url,
                headers=HEADERS,
                params=params,
                timeout=(CONNECT_TIMEOUT, READ_TIMEOUT),
            )

            if resp.status_code == 400 and limit > 50:
                limit = 50
                await asyncio.sleep(0.2)
                continue

            if resp.status_code == 429:
                delay = float(resp.headers.get("Retry-After", 1.0))
                await asyncio.sleep(delay)
                continue

            resp.raise_for_status()
            data = resp.json() or {}
            comments = data.get("comments", [])

            for c in comments:
                yield c

            cursor = data.get("next_cursor")
            if not cursor:
                break

            await asyncio.sleep(SLEEP_BETWEEN_PAGES)

        except Exception as e:
            logger.error(f"Fetcher error: {e}")
            break


async def get_doc(session, external_id):
    query = select(Doc).where(Doc.external_id == external_id)
    result = await session.execute(query)

    return result.scalars().first()


def get_author_full_name(author_data):
    if not author_data:
        return "Unknown"
    parts = [
        author_data.get("last_name"),
        author_data.get("first_name"),
        author_data.get("second_name"),
    ]
    return " ".join(filter(None, parts))


async def save_coment(session, comments_generator):
    total_saved = 0
    async for comment in comments_generator:
        print(json.dumps(comment, ensure_ascii=False, indent=4))
        try:
            external_id = comment.get("document_id")
            doc = await get_doc(session, external_id)
            if doc is None:
                logger.warning(
                    f"Doc {external_id} not found in database. Skipping comment."
                )
                continue
            full_name = get_author_full_name(comment.get("author"))
            raw_date = comment.get("date_created")
            created_dt = datetime.fromisoformat(
                raw_date.replace("Z", "+00:00")
            ).replace(tzinfo=None)

            new_comm = DocComment(
                doc_id=doc.id,
                text=comment.get("text"),
                author_name=full_name,
                origin="api",
                created=created_dt,
            )
            print(new_comm)
            # session.add(new_comm)
            # await session.flush()
            total_saved += 1

        except IntegrityError:
            await session.rollback()
            continue
        except Exception as e:
            await session.rollback()
            logger.error(f"Save error: {e}")
            continue
    # await session.commit()
    return total_saved


async def main():
    period = ("2025-11-02", "2025-11-12")
    start_time = time.perf_counter()

    async with httpx.AsyncClient(proxy=PROXY_URL) as client:
        comments_gen = fetch_all_comments(client, period, LIMIT)

        async with db_helper.session_factory() as session:
            counter = await save_coment(session, comments_gen)

    elapsed = time.perf_counter() - start_time
    logger.info(f"Elapsed: {elapsed:.2f}s | Added: {counter}")


if __name__ == "__main__":
    asyncio.run(main())
