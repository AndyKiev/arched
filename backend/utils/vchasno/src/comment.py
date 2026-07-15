import asyncio
import time
import httpx
from datetime import datetime
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from backend.config.logger import Logger
from backend.database import db_helper
from backend.models.documents import Doc, DocComment
from backend.models.rosters import AuchanToken

logger = Logger(__name__).get_logger()


# def get_proxy(user_creds):
#     proxy_url = f"http://{user_creds['user']}:{quote(user_creds['password'], safe='')}@proxy:3128"
#     return proxy_url


def get_proxy():
    return "http://proxy:3128"


async def get_companies(session):
    query = await session.execute(select(AuchanToken))
    return {item[0].legal_entity_id: item[0].token for item in query.all()}


async def get_docs_by_company(session, company_id, source_id=2):
    query = select(Doc.id, Doc.external_id).where(
        Doc.external_id != None,
        Doc.doc_source_id == source_id,
        Doc.auchan_legal_entity_id == company_id,
    )
    result = await session.execute(query)
    return result.fetchall()


def get_author_full_name(author_data):
    if not author_data:
        return "Unknown"
    parts = [
        author_data.get("last_name"),
        author_data.get("first_name"),
        author_data.get("second_name"),
    ]
    return " ".join(filter(None, parts))


async def fetch_comments_for_doc(
    client: httpx.AsyncClient, doc_external_id: str, token: str, request_creds: dict
):
    url = f"{request_creds['host']}/api/v2/documents/{doc_external_id}/comments"
    headers = {"Authorization": token}
    try:
        resp = await client.get(
            url,
            headers=headers,
            timeout=(
                request_creds["connect_timeout"],
                request_creds["read_timeout"],
            ),
        )

        if resp.status_code == 429:
            delay = float(resp.headers.get("Retry-After", 1.0))
            await asyncio.sleep(delay)
            return await fetch_comments_for_doc(client, doc_external_id, token)

        if resp.status_code == 401:
            logger.error(f"Unauthorized for token: {token[:10]}...")
            return []

        resp.raise_for_status()
        data = resp.json() or {}
        return data.get("comments", [])
    except Exception as e:
        logger.error(f"Error fetching for doc {doc_external_id}: {e}")
        return []


async def save_doc_comments(session, comments_list, db_doc_id):
    saved_in_doc = 0
    for comment in comments_list:
        try:
            full_name = get_author_full_name(comment.get("author"))
            raw_date = comment.get("date_created")
            created_dt = datetime.fromisoformat(
                raw_date.replace("Z", "+00:00")
            ).replace(tzinfo=None)

            text = (comment.get("text") or "").strip()
            if len(text) > 1024:
                text = text[:1021] + "..."

            new_comm = DocComment(
                doc_id=db_doc_id,
                text=text,
                author_name=full_name,
                origin="api",
                created=created_dt,
            )

            session.add(new_comm)
            await session.flush()
            saved_in_doc += 1

        except IntegrityError:
            await session.rollback()
            continue
        except Exception as e:
            await session.rollback()
            logger.error(f"Save error in doc {db_doc_id}: {e}")
            continue
    return saved_in_doc


async def main(user_creds, request_creds):
    start_time = time.perf_counter()
    total_counter = 0
    proxy = get_proxy()
    async with db_helper.session_factory() as session:
        companies = await get_companies(session)
        logger.info(f"Found {len(companies)} companies (tokens) in DB.")

        async with httpx.AsyncClient(proxy=proxy) as client:
            for company_id, token in companies.items():
                logger.info(f"Processing company ID: {company_id}")

                db_docs = await get_docs_by_company(session, company_id)

                if not db_docs:
                    logger.info(f"No docs found for company {company_id}. Skipping.")
                    continue

                for doc_id, doc_external_id in db_docs:
                    api_comments = await fetch_comments_for_doc(
                        client, doc_external_id, token, request_creds
                    )

                    if api_comments:
                        added = await save_doc_comments(session, api_comments, doc_id)
                        total_counter += added
                        if added > 0:
                            logger.info(
                                f"Doc {doc_external_id}: added {added} comments."
                            )

                    await asyncio.sleep(0.05)

                await session.commit()

    elapsed = time.perf_counter() - start_time
    logger.info(f"Elapsed: {elapsed:.2f}s | Total comments added: {total_counter}")


# if __name__ == "__main__":
#     asyncio.run(main())
