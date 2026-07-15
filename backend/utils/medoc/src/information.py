import asyncio
import time
from datetime import datetime
from uuid import uuid4

import httpx
from sqlalchemy.exc import IntegrityError

from backend.config.logger import Logger
from backend.database import db_helper
from backend.models.documents import Doc, DocAddition, DocDirection
from backend.models.rosters import LegalEntity
from backend.utils.medoc.src.adapter import MedocAdapter
from backend.utils.medoc.src.api_client import MedocClient

from .db_queries import get_doc_source, get_doc_type_by_source, get_legal_entity


class MedocService:
    def __init__(self, session, client, logger):
        self.session = session
        self.client = client
        self.logger = logger

    async def get_information(self, org_id: int, period: tuple):
        self.logger.info(
            f"Отримання списку первинних документів для org_id {org_id} за період {period}"
        )
        tasks = [
            self.client.get_primary_documents(org_id, period, "out"),
        ]
        results = await asyncio.gather(*tasks)

        combined_data = []
        for res in results:
            combined_data.extend(res)

        self.logger.info(f"Отримано записів з реєстру: {len(combined_data)}")
        return combined_data

    async def save_data(self, main_data):
        counter = 0
        source_id = await get_doc_source(self.session, "M.E.doc")

        for item in main_data:
            external_id = item.get("DOCID")
            try:
                async with self.session.begin_nested():
                    direction = item.get("DIRECTION")
                    edrpou_auchan = item.get("EDRPOU")
                    doc_name = item.get("DOCNAME")

                    doc_type_id = await get_doc_type_by_source(
                        self.session, source_id, doc_name
                    )
                    le_auchan = await get_legal_entity(self.session, edrpou_auchan)

                    if not le_auchan:
                        self.logger.error(
                            f"Юридичну особу Ашан не знайдено для ЄДРПОУ: {edrpou_auchan}"
                        )
                        continue

                    source_status = str(item.get("STATUS"))
                    source_send_stt = str(item.get("SENDSTT"))

                    if source_status == "3" or source_send_stt == "16":
                        continue

                    doc_date_str = item.get("DOCDATE")
                    date_created_str = item.get("CRTDATE")

                    doc_date = (
                        datetime.strptime(doc_date_str, "%d.%m.%Y %H:%M:%S")
                        if doc_date_str
                        else None
                    )
                    date_created = (
                        datetime.strptime(date_created_str, "%d.%m.%Y %H:%M:%S")
                        if date_created_str
                        else None
                    )

                    status = "ready" if str(item.get("DOCSTATUS")) == "7" else "waiting"

                    new_doc = Doc(
                        number=str(uuid4()),
                        status=status,
                        upload_method="api",
                        direction=direction,
                        external_id=external_id,
                        doc_number=item.get("DOCNUM"),
                        name=doc_name,
                        date=doc_date,
                        doc_source_id=source_id,
                        doc_type_id=doc_type_id,
                        auchan_legal_entity_id=le_auchan.id,
                        date_created=date_created,
                    )

                    partner_edrpou = item.get("PARTNER_ERDPOU")
                    partner_le = await get_legal_entity(self.session, partner_edrpou)

                    if not partner_le:
                        self.logger.info(
                            f"Створення нового партнера: {item.get('PARTNER_NAME')}"
                        )
                        partner_le = LegalEntity(
                            name=item.get("PARTNER_NAME") or " ",
                            reg_number=partner_edrpou,
                            is_auchan=False,
                            activated=1,
                            method="auto",
                        )
                        self.session.add(partner_le)
                        await self.session.flush()

                    new_doc.legal_entities.append(partner_le)
                    new_doc.legal_entities.append(le_auchan)

                    self.session.add(new_doc)
                    await self.session.flush()

                    if direction == "out":
                        s_id, r_id = le_auchan.id, partner_le.id
                    else:
                        s_id, r_id = partner_le.id, le_auchan.id

                    self.session.add(
                        DocDirection(
                            doc_id=new_doc.id,
                            sender_id=s_id,
                            receiver_id=r_id,
                        )
                    )

                    last_update = item.get("LASTUPDATE")
                    mod_date = item.get("MODDATE")

                    date_delivered = (
                        datetime.strptime(last_update, "%d.%m.%Y %H:%M:%S")
                        if last_update
                        else None
                    )
                    date_finished = (
                        datetime.strptime(mod_date, "%d.%m.%Y %H:%M:%S")
                        if mod_date
                        else None
                    )

                    child_id = next(
                        (
                            c.get("DOCID")
                            for c in main_data
                            if c.get("IDPARENT") == external_id
                        ),
                        None,
                    )

                    new_doc_addition = DocAddition(
                        doc_id=new_doc.id,
                        status=source_send_stt,
                        type=item.get("CHARCODE"),
                        amount=item.get("DOCSUM"),
                        date_delivered=date_delivered,
                        date_finished=date_finished,
                        is_archived=bool(item.get("INTRASH")),
                        parent=item.get("IDPARENT"),
                        children=str(child_id) if child_id else None,
                    )

                    self.session.add(new_doc_addition)
                    await self.session.flush()

                    counter += 1
                    self.logger.info(f"Додано документ: {new_doc.doc_number}")

            except IntegrityError:
                self.logger.warning(f"Документ {external_id} вже існує в базі")
            except Exception as e:
                self.logger.error(f"Помилка обробки документа {external_id}: {e}")

        await self.session.commit()
        return counter


async def main(request_creds):

    my_logger = Logger("MEDOC_SERVICE").get_logger()
    periods = [
        # Листопад 2025
        ("2025/11/01", "2025/11/03"),
        ("2025/11/04", "2025/11/06"),
        ("2025/11/07", "2025/11/09"),
        ("2025/11/10", "2025/11/12"),
        ("2025/11/13", "2025/11/15"),
        ("2025/11/16", "2025/11/18"),
        ("2025/11/19", "2025/11/21"),
        ("2025/11/22", "2025/11/24"),
        ("2025/11/25", "2025/11/27"),
        ("2025/11/28", "2025/11/30"),
        # Грудень 2025
        ("2025/12/01", "2025/12/03"),
        ("2025/12/04", "2025/12/06"),
        ("2025/12/07", "2025/12/09"),
        ("2025/12/10", "2025/12/12"),
        ("2025/12/13", "2025/12/15"),
        ("2025/12/16", "2025/12/18"),
        ("2025/12/19", "2025/12/21"),
        ("2025/12/22", "2025/12/24"),
        ("2025/12/25", "2025/12/27"),
        ("2025/12/28", "2025/12/31"),
        # Січень 2026
        ("2026/01/01", "2026/01/03"),
        ("2026/01/04", "2026/01/06"),
        ("2026/01/07", "2026/01/09"),
        ("2026/01/10", "2026/01/12"),
        ("2026/01/13", "2026/01/15"),
        ("2026/01/16", "2026/01/18"),
        ("2026/01/19", "2026/01/21"),
        ("2026/01/22", "2026/01/24"),
        ("2026/01/25", "2026/01/27"),
        ("2026/01/28", "2026/01/31"),
    ]

    async with httpx.AsyncClient(
        timeout=300.0, trust_env=False, follow_redirects=True
    ) as http_client:
        medoc_client = MedocClient(http_client, request_creds)

        for period in periods:
            start_time = time.perf_counter()
            total_added = 0

            async with db_helper.session_factory() as session:
                medoc_adapter = MedocAdapter(medoc_client, my_logger, session)
                service = MedocService(session, medoc_client, my_logger)

                for org_id in await medoc_adapter._init_org_ids():
                    raw_data = await service.get_information(org_id, period)
                    if not raw_data:
                        continue

                    my_logger.info(
                        f"Завантаження деталей про документи для org_id: {org_id}..."
                    )

                    tasks = [
                        medoc_adapter.get_enriched_doc_info(org_id, item)
                        for item in raw_data
                    ]
                    detailed_docs = await asyncio.gather(*tasks)
                    detailed_docs = [d for d in detailed_docs if d]

                    count = await service.save_data(detailed_docs)
                    total_added += count

            elapsed = time.perf_counter() - start_time
            my_logger.info(
                f"Період {period} завершено за {elapsed:.2f}с. Додано записів по всіх компаніях: {total_added}"
            )
