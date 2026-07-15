import json
import os
import time
from datetime import datetime, timedelta
from urllib.parse import quote
from uuid import uuid4

import requests
from sqlalchemy import select


from backend.database import db_helper
from backend.config.logger import Logger
from backend.models import (
    AuchanToken,
    Doc,
    DocAddition,
    DocSource,
    DocTypesBySource,
    LegalEntity,
    DocDirection,
)

logger = Logger(__name__).get_logger()


async def get_period(db_helper, history):

    if history:
        async with db_helper.session_factory() as session:
            query = await session.execute(
                select(Doc.date_created).order_by(Doc.date_created).limit(1)
            )
            last_date = query.scalar_one_or_none()

        logger.info(
            f"Завантаження документів за попередній період. Остання дата документів в БД: {last_date}"
        )

        if last_date:
            date_from = last_date - timedelta(days=3)
            date_to = last_date - timedelta(days=1)
        else:
            date_from = datetime.now() - timedelta(days=9)
            date_to = datetime.now() - timedelta(days=8)
    else:
        date_from = datetime.now() - timedelta(days=6)
        date_to = datetime.now() - timedelta(days=5)

    date_from = date_from.strftime("%Y-%m-%d")
    date_to = date_to.strftime("%Y-%m-%d")

    with open("date_file.txt", "w") as f:
        f.write(f"request period: {date_from} {date_to}")

    logger.info(f"Період завантаження документів: {date_from} {date_to}")

    return date_from, date_to


async def get_companies(db_helper):

    async with db_helper.session_factory() as session:
        query = await session.execute(
            select(AuchanToken).where(AuchanToken.activate == True)
        )
        companies = {item[0].legal_entity_id: item[0].token for item in query.all()}

    return companies


async def get_legal_entities(session):

    query = await session.execute(select(LegalEntity))
    legal_entities = {item[0].reg_number: item for item in query.all()}
    return legal_entities


# def get_proxy(user_creds):
#     proxy_url = f"http://{user_creds['user']}:{quote(user_creds['password'], safe='')}@proxy:3128"
#     return {"http": proxy_url, "https": proxy_url}


def get_proxy():
    return {"http": "http://proxy:3128", "https": "http://proxy:3128"}


def get_request(endpoint, params, user_creds, request_creds, token):
    """
    Загальний збирач з пагінацією cursor
    """
    url = f"{request_creds['host']}{endpoint}"
    headers = {"Authorization": token}
    proxy = get_proxy()

    all_items = []
    cursor = None

    while True:

        if cursor:
            params["cursor"] = cursor

        response = requests.get(
            url,
            headers=headers,
            proxies=proxy,
            params=params,
            timeout=(request_creds["connect_timeout"], request_creds["read_timeout"]),
            verify=True,
        )

        if response.status_code == 429:
            delay = float(response.headers.get("Retry-After", 1.0))
            time.sleep(delay)
            continue

        response.raise_for_status()
        # time.sleep(30)

        data = response.json() or {}

        # спискове поле у цих двох ендпоінтах — "documents"
        items = data.get("documents", [])
        all_items.extend(items)

        cursor = data.get("next_cursor")
        if not cursor:
            break

        time.sleep(request_creds["sleep_between_pages"])

    time.sleep(2)

    logger.info(f"Для компанії Ашан {token} список документів (даних): {all_items}")

    return all_items


def get_out_information(user_creds, request_creds, period, company_id, token):
    """
    Отримання статусів вихідних документів (повна вибірка з пагінацією)
    """
    endpoint = "/api/v2/documents"
    params = {
        "date_from": period[0],
        "date_to": period[1],
        "with_tags": 1,
        "with_document_fields": 1,
        "with_recipients": 1,
        "with_connections": 1,
    }

    documents = get_request(endpoint, params, user_creds, request_creds, token)
    return {
        "direction": "out",
        "company_id": company_id,
        "documents": documents,
    }


def get_in_information(user_creds, request_creds, period, company_id, token):
    """
    Отримання вхідних документів (повна вибірка з пагінацією)
    """
    endpoint = "/api/v2/incoming-documents"
    params = {
        "date_created_from": period[0],
        "date_created_to": period[1],
        "with_document_fields": 1,
        "with_recipients": 1,
        "with_connections": 1,
    }
    documents = get_request(endpoint, params, user_creds, request_creds, token)
    return {"direction": "in", "company_id": company_id, "documents": documents}


# save data to testing
from pathlib import Path

DATA_FILE = Path("external_data.json")


def save_response(data: dict | list) -> None:
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)

    with DATA_FILE.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def load_response() -> dict | list | None:
    if not DATA_FILE.exists():
        return []
    with DATA_FILE.open("r", encoding="utf-8") as f:
        return json.load(f)


def get_information(user_creds, request_creds, period, companies):

    main_data = []  # prod
    # main_data = load_response()  # data for testing

    if not main_data:

        logger.info("Дані отримані з API")

        for company_id, token in companies.items():

            logger.info(f"Беремо вихідні документи компанії {company_id}...")
            out_data = get_out_information(
                user_creds, request_creds, period, company_id, token
            )
            if out_data["documents"]:
                main_data.append(out_data)

            logger.info(f"Всього вихідних документів: {len(out_data['documents'])}")
            logger.info(f"Дані по документам: {out_data['documents']}")

            logger.info(f"Беремо вхідні документи компанії {company_id}...")
            in_data = get_in_information(
                user_creds, request_creds, period, company_id, token
            )
            logger.info(f"Всього вхідні документів: {len(in_data['documents'])}")
            logger.info(f"Дані по документам:: {in_data['documents']}")

            if out_data["documents"]:
                main_data.extend([out_data])

            if in_data["documents"]:
                main_data.extend([in_data])

            # save_response(main_data)  # testing
    else:
        logger.info("Дані завантажені з файла")

    return main_data


async def get_doc_source(session, source_name="Вчасно"):
    query = await session.execute(
        select(DocSource.id).where(DocSource.name == source_name)
    )
    return query.scalar_one_or_none()


async def get_types_by_source(session, source_id):
    query = await session.execute(
        select(DocTypesBySource).where(
            DocTypesBySource.doc_source_id == source_id,
            DocTypesBySource.activated == 1,
        )
    )
    types_by_source = {
        q[0].external_code: {
            "external_name": q[0].external_name,
            "external_status": q[0].external_status,
            "direction": q[0].direction,
            "activated": q[0].activated,
            "doc_source_id": q[0].doc_source_id,
            "doc_type_id": q[0].doc_type_id,
        }
        for q in query.all()
        if q[0].external_code
    }
    return types_by_source


def check_doc(document_direction, request_direction):
    """
    Якщо тип документа в нашій БД має direction both ми його
    зберігаємо in та out
    В інших випадках ми звіряємо direction в БД та direction запита
    якщо вони співпадають - зберігаємо, ні - пропускаємо
    """
    if document_direction == "both":
        return True
    elif document_direction == request_direction:
        return True

    return False


async def save_data(db_helper, main_data: list):
    counter = 0

    async with db_helper.session_factory() as session:

        source_id = await get_doc_source(session)
        types_by_source = await get_types_by_source(session, source_id)
        legal_entities = await get_legal_entities(session)
        external_ids_list = []

        query = await session.execute(select(Doc))
        doc_ex_ids = {item[0].external_id: item[0].id for item in query.all()}

        query = await session.execute(select(DocDirection))
        check_lst = [item[0].doc_id for item in query.all()]

        for data in main_data:
            direction = data["direction"]
            # TODO for testing
            # counter = 1

            for i in range(0, len(data["documents"]), 1000):
                batch = data["documents"][i : i + 1000]
                try:
                    for row in batch:

                        logger.info(f"Обробка документа {row}")

                        if row.get("id") in external_ids_list:
                            logger.warning(
                                f"Документ external_id {row.get('id')} присутній в БД (1)"
                            )
                            continue
                        elif row.get("id") in doc_ex_ids:
                            logger.warning(
                                f"Документ external_id {row.get('id')} присутній в БД (2)"
                            )
                            continue
                        else:
                            external_ids_list.append(row.get("id"))

                        source_type = str(row["category"])
                        types_by_source_value = types_by_source.get(source_type, {})

                        is_internal = row.get("is_internal")
                        if is_internal is True or str(is_internal).lower() == "true":
                            direction = "internal"

                        check = check_doc(
                            types_by_source_value.get("direction"), direction
                        )
                        if not check:
                            continue

                        source_status = str(row["status"])

                        # статус Вчасно 7006 це документ відхилено, нам такі не треба
                        if source_status == "7006":
                            logger.warning(
                                f"Документ external_id {row.get('id')} статус 7006 (відхилено), пропускаємо"
                            )
                            continue

                        type_data = types_by_source.get(str(row["category"]))
                        doc_type_id = type_data["doc_type_id"]

                        if source_status in types_by_source_value.get(
                            "external_status"
                        ):
                            status = "ready"
                            logger.warning(
                                f"Документ external_id {row.get('id')} статус успішний (статус в ЕДО {source_status}, тип документа {type_data['doc_type_id']})"
                            )
                        else:
                            status = "waiting"
                            logger.warning(
                                f"Документ external_id {row.get('id')} статус очікує (статус в ЕДО {source_status}, тип документа {type_data['doc_type_id']})"
                            )

                        date_ = row.get("date")
                        if date_:
                            date_ = datetime.fromisoformat(date_)

                        date_created = row.get("date_created")
                        if date_created:
                            date_created = datetime.fromisoformat(date_created)

                        # 2 спроби створити
                        count = 2
                        while count > 0:
                            count -= 1
                            try:
                                item = Doc(
                                    number=str(uuid4()),
                                    status=status,
                                    upload_method="api",
                                    direction=direction,
                                    external_id=row.get("id"),
                                    doc_number=row.get("number"),
                                    name=row.get("title"),
                                    date=date_,
                                    doc_source_id=source_id,
                                    doc_type_id=doc_type_id,
                                    auchan_legal_entity_id=data.get("company_id"),
                                    date_created=date_created,
                                )

                                break

                            except Exception as e:
                                logger.error(f"create new item Doc error {e}")
                                await session.rollback()

                        logger.info(f"Дані додано в docs")

                        recipients = {
                            int(r["edrpou"]): r["name"] for r in row["recipients"]
                        }

                        for edrpou, name in recipients.items():
                            company = legal_entities.get(edrpou)

                            if name is None:
                                name = " "

                            if not company:
                                legal_entity = LegalEntity(
                                    name=name,
                                    reg_number=int(edrpou),
                                    is_auchan=False,
                                    method="auto",
                                )
                                session.add(legal_entity)
                                await session.flush()

                                legal_entities[edrpou] = (legal_entity,)

                                company = legal_entity
                            else:
                                try:
                                    company = company[0]
                                except Exception as e:
                                    pass

                            item.legal_entities.append(company)
                            logger.info(
                                f"Дані по стороні документа додано {edrpou} {name} {company}"
                            )

                            session.add(item)
                            await session.flush()

                        date_delivered = row.get("date_delivered")
                        if date_delivered:
                            date_delivered = datetime.fromisoformat(date_delivered)

                        date_finished = row.get("date_finished")
                        if date_finished:
                            date_finished = datetime.fromisoformat(date_finished)

                        item2 = DocAddition(
                            doc_id=item.id,
                            status=row.get("status"),
                            type=row.get("type"),
                            amount=row.get("amount"),  # коп.
                            date_delivered=date_delivered,
                            date_finished=date_finished,
                            is_archived=row.get("is_archived"),
                            parent=row.get("parent"),
                            children=str(row.get("children")),
                        )

                        session.add(item2)

                        logger.info(f"Дані додано в doc_additions")

                        if item.id in check_lst:
                            continue

                        check_lst.append(item.id)

                        recipients = {
                            int(r["edrpou"]): r["name"] for r in row["recipients"]
                        }

                        company_auchan_id = data["company_id"]
                        company_part2_id = company_auchan_id

                        for edrpou, name in recipients.items():
                            company = legal_entities.get(edrpou)[0]
                            if company.id != company_auchan_id:
                                company_part2_id = company.id
                                break

                        if direction == "out":
                            if row.get("first_sign_by") == "owner":
                                sender_id = company_auchan_id
                                receiver_id = company_part2_id
                            elif row.get("first_sign_by") == "recipient":
                                if row.get("status") in [7000, 7001, 7002, 7003]:
                                    sender_id = company_auchan_id
                                    receiver_id = company_part2_id
                                elif row.get("status") in [7004, 7006, 7007, 7008]:
                                    sender_id = company_part2_id
                                    receiver_id = company_auchan_id

                        elif direction == "in":
                            if row.get("first_sign_by") == "owner":
                                sender_id = company_part2_id
                                receiver_id = company_auchan_id
                            elif row.get("first_sign_by") == "recipient":
                                if row.get("status") in [7000, 7001, 7002, 7003]:
                                    sender_id = company_part2_id
                                    receiver_id = company_auchan_id
                                elif row.get("status") in [7004, 7006, 7007, 7008]:
                                    sender_id = company_auchan_id
                                    receiver_id = company_part2_id

                        doc_direction = DocDirection(
                            doc_id=item.id,
                            sender_id=sender_id,
                            receiver_id=receiver_id,
                        )

                        session.add(doc_direction)
                        await session.flush()

                        logger.info(
                            f"Дані додано в doc_direction (id {doc_direction.id}) відправник {sender_id} отримувач {receiver_id}"
                        )

                        counter += 1

                except Exception as e:
                    logger.error(f"Помилка {e}")
                    await session.rollback()

                await session.commit()

    return counter


async def main(user_creds, request_creds, history=False):
    periods = [
        ("2025-11-01", "2025-11-03"),
        ("2025-11-04", "2025-11-06"),
        ("2025-11-07", "2025-11-09"),
        ("2025-11-10", "2025-11-12"),
        ("2025-11-13", "2025-11-15"),
        ("2025-11-16", "2025-11-18"),
        ("2025-11-19", "2025-11-21"),
        ("2025-11-22", "2025-11-24"),
        ("2025-11-25", "2025-11-27"),
        ("2025-11-28", "2025-11-30"),
        ("2025-12-01", "2025-12-03"),
        ("2025-12-04", "2025-12-06"),
        ("2025-12-07", "2025-12-09"),
        ("2025-12-10", "2025-12-12"),
        ("2025-12-13", "2025-12-15"),
        ("2025-12-16", "2025-12-18"),
        ("2025-12-19", "2025-12-21"),
        ("2025-12-22", "2025-12-24"),
        ("2025-12-25", "2025-12-27"),
        ("2025-12-28", "2025-12-31"),
        ("2026-01-01", "2026-01-03"),
        ("2026-01-04", "2026-01-06"),
        ("2026-01-07", "2026-01-09"),
        ("2026-01-10", "2026-01-12"),
        ("2026-01-13", "2026-01-15"),
        ("2026-01-16", "2026-01-18"),
        ("2026-01-19", "2026-01-21"),
        ("2026-01-22", "2026-01-24"),
        ("2026-01-25", "2026-01-27"),
        ("2026-01-28", "2026-01-31"),
    ]

    for period in periods:
        logger.info("Завантаження детальної інформації про документи...")
        start = time.perf_counter()
        # period = await get_period(db_helper, history)

        auchan_companies = await get_companies(db_helper)
        # auchan_companies = {"5766": "hnnRPXpRiXHxojB0hAkvO8gX85MHB7LPqo6S"}
        logger.info(f"Беремо список компаній Ашан: {auchan_companies}")

        information = get_information(
            user_creds, request_creds, period, auchan_companies
        )
        counter = await save_data(db_helper, information)

        elapsed = time.perf_counter() - start
        logger.info(
            f"Період {period} завершено за {elapsed:.2f}с. Додано записів: {counter}"
        )
