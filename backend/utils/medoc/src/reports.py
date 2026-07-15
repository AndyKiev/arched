import asyncio
import time
from datetime import datetime
from uuid import uuid4

import httpx
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from backend.config.logger import Logger
from backend.database import db_helper
from backend.models import Report
from backend.models.reports import ReportComment
from backend.utils.medoc.src.api_client import MedocClient
from backend.utils.medoc.src.adapter import MedocAdapter
from .db_queries import (
    get_all_auchan_legal_entities_edrpou,
    get_doc_source,
    get_legal_entity2,
    get_report_codes,
)


class ReportMedocService:
    def __init__(self, session, adapter, logger):
        self.session = session
        self.adapter = adapter
        self.logger = logger

    async def save_data(self, main_data, edrpou_auchan):
        counter = 0

        source_id = await get_doc_source(self.session, "M.E.doc")
        company = await get_legal_entity2(self.session, edrpou_auchan)
        report_codes_mapping = await get_report_codes(self.session)

        if not company:
            self.logger.error(
                f"Юридичну особу Ашан не знайдено для ЄДРПОУ: {edrpou_auchan}"
            )
            return counter

        for item in main_data:
            external_id = str(int(item["CODE"]))
            try:
                async with self.session.begin_nested():
                    code_id = report_codes_mapping.get(item["CHARCODE"], "999")

                    # КРОК 1: Перевіряємо, чи такий звіт взагалі вже є в базі даних
                    existing_report = await self.session.scalar(
                        select(Report).where(
                            Report.external_id == external_id,
                            Report.company_id == company.id,
                            Report.doc_source_id == source_id,
                        )
                    )

                    if existing_report:
                        target_report_id = existing_report.id
                        self.logger.info(
                            f"Звіт {external_id} вже існує. Перевірка коментарів..."
                        )
                    else:
                        # Якщо звіту немає — створюємо новий
                        report = Report(
                            number=str(uuid4()),
                            status="ready",
                            upload_method="api",
                            external_id=external_id,
                            external_ids=item["codes"],
                            name=item["NAME"],
                            period=item["PERTYPE"],
                            date=datetime.strptime(
                                item["PERDATE"][:10], "%d.%m.%Y"
                            ).date(),
                            doc_source_id=source_id,
                            company_id=company.id,
                            report_code_id=code_id,
                            date_create=datetime.strptime(
                                item["CRTDATE"], "%d.%m.%Y %H:%M:%S"
                            ),
                            date_mod=datetime.strptime(
                                item["MODDATE"], "%d.%m.%Y %H:%M:%S"
                            ),
                            date_update=datetime.strptime(
                                item["LASTUPDATE"], "%d.%m.%Y %H:%M:%S"
                            ),
                            date_accept=datetime.strptime(
                                item["MODDATE"], "%d.%m.%Y %H:%M:%S"
                            ),
                        )
                        self.session.add(report)
                        await self.session.flush()
                        target_report_id = report.id
                        counter += 1

                    # КРОК 2: Перевіряємо коментар суто по ОДНОЗНАЧНОМУ target_report_id
                    if item.get("comment"):
                        stmt = select(ReportComment).where(
                            ReportComment.report_id == target_report_id,
                            ReportComment.text == item.get("comment"),
                            ReportComment.origin == "api",
                        )
                        result = await self.session.execute(stmt)
                        comment_exists = result.scalars().first()

                        if not comment_exists:
                            comment = ReportComment(
                                report_id=target_report_id,
                                author_name=item.get("user"),
                                origin="api",
                                text=item.get("comment"),
                            )
                            self.session.add(comment)
                            await self.session.flush()

                            self.logger.info(
                                f"Додано коментар для звіту ID: {target_report_id}, користувач {item['user']}"
                            )

            except IntegrityError:
                self.logger.warning(
                    f"Конфлікт унікальності для звіту {external_id}, пропускаємо."
                )
            except Exception as e:
                self.logger.error(f"Помилка обробки звіту {external_id}: {e}")

        await self.session.commit()
        return counter


async def main(request_creds):
    my_logger = Logger("REPORT_MEDOC_SERVICE").get_logger()
    periods = [("2026/02/01", "2026/02/02")]

    if len(my_logger.handlers) > 1:
        my_logger.handlers = [my_logger.handlers[0]]

    async with httpx.AsyncClient(timeout=300.0) as http_client:
        medoc_client = MedocClient(http_client, request_creds)

        for period in periods:
            start_time = time.perf_counter()

            async with db_helper.session_factory() as session:
                medoc_adapter = MedocAdapter(medoc_client, my_logger, session)
                service = ReportMedocService(session, medoc_adapter, my_logger)
                report_codes = await get_report_codes(session)

                edrpou_list = await get_all_auchan_legal_entities_edrpou(session)

                if not edrpou_list:
                    my_logger.warning(
                        "Список ЄДРПОУ порожній. Синхронізація неможлива."
                    )
                    return

                total_added = 0

                for edrpou in edrpou_list:
                    org_res = await medoc_client.get_id_orgs(edrpou)
                    if not org_res or not org_res.get("Value"):
                        my_logger.error(
                            f"Не вдалося отримати org_id з Медок для ЄДРПОУ: {edrpou}"
                        )
                        continue

                    org_id = int(org_res["Value"])
                    my_logger.info(
                        f"Старт синхронізації для компанії ЄДРПОУ: {edrpou} (org_id: {org_id})"
                    )

                    for char_code in report_codes.keys():
                        my_logger.info(
                            f"Запит звітів для org_id {org_id}, коду: {char_code}"
                        )
                        data = await medoc_client.get_reports(org_id, char_code)

                        if not data:
                            continue

                        my_logger.info(
                            f"Отримано {len(data)} звітів для організації {org_id}, оновлення інформації..."
                        )
                        tasks = [
                            medoc_client.update_report(org_id, item) for item in data
                        ]
                        detailed_data = await asyncio.gather(*tasks)

                        added_count = await service.save_data(detailed_data, edrpou)
                        total_added += added_count

                elapsed = time.perf_counter() - start_time
                my_logger.info(
                    f"Період {period} завершено за {elapsed:.2f}с. Всього додано звітів: {total_added}"
                )
