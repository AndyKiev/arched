import json
from urllib.parse import quote
import httpx
from loguru import logger
from sqlalchemy import select, update

from backend.database import db_helper
from backend.models.documents import Doc
from backend.models.rosters import AuchanToken


def get_proxy(user_creds):
    proxy_url = f"http://{user_creds['user']}:{quote(user_creds['password'], safe='')}@proxy:3128"
    return proxy_url


async def get_request(
    client: httpx.AsyncClient,
    url: str,
    params: dict,
    headers: dict = None,
) -> dict:
    try:
        response = await client.get(url, params=params, headers=headers, timeout=30.0)
        response.raise_for_status()
        return response.json()
    except Exception as e:
        logger.error(f"Request error {url}: {e}")
        return {}


async def get_internal_documents(
    client: httpx.AsyncClient, request_creds: dict, token: str, period: tuple
):
    url = f"{request_creds['host']}/api/v2/documents"
    params = {
        "date_from": period[0],
        "date_to": period[1],
        "is_internal": "true",
    }
    headers = {"Authorization": token}

    logger.info(f"Fetching documents for token: {token[:10]}...")
    json_data = await get_request(client, url, params, headers)

    documents = json_data.get("documents", [])
    print(json.dumps(documents, ensure_ascii=False, indent=4))
    doc_ids = [str(doc.get("id")) for doc in documents if doc.get("id")]

    logger.success(f"Received {len(documents)} documents")
    return doc_ids


async def get_companies(session):
    query = await session.execute(select(AuchanToken))
    result = {item[0].legal_entity_id: item[0].token for item in query.all()}
    return result


async def update_documents_to_internal(session, doc_ids: list[str]):
    if not doc_ids:
        return

    logger.info(f"Updating {len(doc_ids)} docs in DB to local")
    stmt = update(Doc).where(Doc.external_id.in_(doc_ids)).values(direction="internal")
    result = await session.execute(stmt)
    await session.commit()
    logger.success(f"Оновлення завершено. Зачеплено рядків: {result.rowcount}")


async def main(request_creds, user_creds):
    proxy = get_proxy(user_creds)

    periods = [("2026-01-01", "2026-01-03")]

    for period in periods:
        async with db_helper.session_factory() as session:
            companies = await get_companies(session)
            logger.info(f"Fetched {len(companies)} companies from DB")

            async with httpx.AsyncClient(proxy=proxy) as client:
                for legal_entity_id, token in companies.items():
                    logger.info(f"Processing company: {legal_entity_id}")

                    doc_ids = await get_internal_documents(
                        client, request_creds, token, period
                    )
                    if doc_ids:
                        await update_documents_to_internal(session, doc_ids)
                    else:
                        logger.info(f"No internal docs for {legal_entity_id} to update")

    logger.info("Finished processing all companies")
