import asyncio
import os
import httpx
from urllib.parse import quote
from sqlalchemy import select

from backend.config.logger import Logger
from backend.database import db_helper
from backend.models.documents import Doc, DocTypesBySource
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models.rosters import AuchanToken
from backend.utils.vchasno.src.information import get_doc_source


logger = Logger(__name__).get_logger()


async def get_companies(session):
    query = await session.execute(select(AuchanToken))
    companies = {item[0].legal_entity_id: item[0].token for item in query.all()}

    return companies


# def get_proxy(user_creds):
#     proxy_url = f"http://{user_creds['user']}:{quote(user_creds['password'], safe='')}@proxy:3128"
#     return proxy_url


async def get_request(
    client: httpx.AsyncClient,
    url: str,
    params: dict,
    headers: dict = None,
) -> list:
    try:
        response = await client.post(url, params=params, headers=headers)
        response.raise_for_status()
        return response.json() or []
    except Exception as e:
        logger.error(f"Request error {url}: {e}")
        return []


async def get_doc_statuses(
    client: httpx.AsyncClient, req_creds: dict, document_ids: list[str], token
):
    url = f"{req_creds['host']}/api/v2/documents/statuses"
    headers = {"Authorization": token}

    payload = {"idOrg": 779, "document_ids": document_ids}

    response = await client.post(url, json=payload, headers=headers)

    return response.json()


async def get_waiting_documents(session: AsyncSession, source_id: int):
    result = await session.scalars(
        select(Doc).where(Doc.doc_source_id == source_id, Doc.status == "waiting")
    )
    return result.all()


async def get_vchasno_type_settings(session: AsyncSession, source_id: int):
    query = await session.execute(
        select(DocTypesBySource).where(
            DocTypesBySource.doc_source_id == source_id, DocTypesBySource.activated == 1
        )
    )
    return {
        str(q[0].external_code): {
            "ready_statuses": str(q[0].external_status).split(","),
            "doc_type_id": q[0].doc_type_id,
        }
        for q in query.all()
        if q[0].external_code
    }


def determine_internal_status(vchasno_status: int, ready_list: list) -> str:
    status_str = str(vchasno_status)
    return "ready" if status_str in ready_list else "waiting"


async def process_sync_status(data_list: list, settings: dict, docs_map: dict):
    updated_count = 0
    for entry in data_list:
        doc_id = entry.get("document_id")
        new_vchasno_status = entry.get("status_id")

        doc_obj = docs_map.get(doc_id)
        if not doc_obj:
            continue

        type_cfg = next(
            (v for v in settings.values() if v["doc_type_id"] == doc_obj.doc_type_id),
            None,
        )

        if type_cfg:
            new_status = determine_internal_status(
                new_vchasno_status, type_cfg["ready_statuses"]
            )

            if doc_obj.status != new_status:
                doc_obj.status = new_status
                updated_count += 1
                logger.info(f"Doc {doc_id} -> {new_status}")
            else:
                logger.debug(
                    f"⏳ STILL WAITING: {doc_id} (status {new_vchasno_status})"
                )
    return updated_count


def get_proxy():
    return "http://proxy:3128"


async def main(req_creds, user_creds):
    # proxy_url = f"http://{user_creds['user']}:{quote(user_creds['password'], safe='')}@proxy:3128"
    proxy_url = get_proxy()
    async with db_helper.session_factory() as session:
        companies = await get_companies(session)
        source_id = await get_doc_source(session)
        settings = await get_vchasno_type_settings(session, source_id)

        waiting_docs = await get_waiting_documents(session, source_id)
        if not waiting_docs:
            logger.info("Нічого оновлювати.")
            return

        total_updated = 0

        async with httpx.AsyncClient(proxy=proxy_url, timeout=60.0) as client:
            for company_id, token in companies.items():
                company_docs = [
                    d for d in waiting_docs if d.auchan_legal_entity_id == company_id
                ]

                if not company_docs:
                    continue

                logger.info(
                    f"Обробка компанії ID={company_id}: знайдено {len(company_docs)} waiting документів"
                )

                docs_map = {d.external_id: d for d in company_docs}
                external_ids = list(docs_map.keys())

                batch_size = 10
                for i in range(0, len(external_ids), batch_size):
                    batch = external_ids[i : i + batch_size]

                    response_data = await get_doc_statuses(
                        client, req_creds, batch, token
                    )

                    if response_data:
                        data_list = response_data.get("data_list", [])
                        count = await process_sync_status(data_list, settings, docs_map)
                        total_updated += count

                    await asyncio.sleep(0.2)

        logger.info(f"Синхронізація завершена. Оновлено: {total_updated}")
        await session.commit()
