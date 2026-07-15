import asyncio
from datetime import datetime, timedelta
from backend.services.interfaces import BaseDocumentProvider, BaseReportProvider
from backend.utils.medoc.src.api_client import MedocClient
from backend.utils.medoc.src.db_queries import get_all_auchan_legal_entities_edrpou


class MedocAdapter(BaseDocumentProvider, BaseReportProvider):
    def __init__(self, medoc_client: MedocClient, logger, session):
        self.client = medoc_client
        self.logger = logger
        self.session = session

    def _enrich_doc_data(self, json_data: dict, raw_item: dict) -> dict:
        if not json_data:
            return {}

        json_data["PARTNER_ERDPOU"] = raw_item.get("partner_edrpou")
        json_data["PARTNER_NAME"] = raw_item.get("partner_name")
        json_data["DOCSUM"] = raw_item.get("docsum")
        json_data["DOCSTATUS"] = raw_item.get("status")
        json_data["DIRECTION"] = raw_item.get("direction")
        return json_data

    async def get_enriched_doc_info(self, org_id: int, item: dict) -> dict:
        json_data = await self.client.get_doc_info(org_id, item)
        return self._enrich_doc_data(json_data, item)

    async def _init_org_ids(self) -> list[int]:
        edrpou_list = await get_all_auchan_legal_entities_edrpou(self.session)
        if not edrpou_list:
            self.logger.warning("У базі даних не знайдено ЄДРПОУ компаній Ашан.")
            return []

        tasks = [self.client.get_id_orgs(edrpou) for edrpou in edrpou_list]
        results = await asyncio.gather(*tasks)

        org_ids = [int(res["Value"]) for res in results if res and res.get("Value")]
        unique_org_ids = list(set(org_ids))

        return unique_org_ids

    def _chunk_period(
        self, start_str: str, end_str: str, days_step: int = 3
    ) -> list[tuple[str, str]]:
        start_dt = datetime.strptime(start_str, "%Y/%m/%d")
        end_dt = datetime.strptime(end_str, "%Y/%m/%d")

        chunks = []
        current_start = start_dt

        while current_start < end_dt:
            current_end = min(current_start + timedelta(days=days_step), end_dt)
            chunks.append(
                (current_start.strftime("%Y/%m/%d"), current_end.strftime("%Y/%m/%d"))
            )
            current_start = current_end + timedelta(days=1)

        return chunks

    async def get_information_for_org(
        self, org_id: int, period: tuple[str, str]
    ) -> list[dict]:
        periods_chunks = self._chunk_period(period[0], period[1], days_step=3)
        combined_data = []

        for chunk in periods_chunks:
            tasks = [
                self.client.get_primary_documents(org_id, chunk, "out"),
            ]

            try:
                results = await asyncio.gather(*tasks)
                for res in results:
                    if res:
                        combined_data.extend(res)
            except Exception as e:
                self.logger.error(
                    f"Помилка отримання даних для org_id {org_id} за під-період {chunk[0]}-{chunk[1]}: {e}"
                )
        return combined_data

    async def fetch_documents_for_period(
        self, start: datetime, end: datetime
    ) -> list[dict]:
        period_str = (
            start.strftime("%Y/%m/%d"),
            end.strftime("%Y/%m/%d"),
        )
        self.logger.info(
            f"Старт синхронізації документів за період: {period_str[0]} - {period_str[1]}"
        )

        org_ids = await self._init_org_ids()
        if not org_ids:
            return []

        all_normalized_docs = []

        for org_id in org_ids:
            self.logger.info(f"Збір реєстру для організації ID: {org_id}")
            raw_data = await self.get_information_for_org(org_id, period_str)

            if not raw_data:
                continue

            self.logger.info(
                f"Запуск паралельного завантаження деталей для {len(raw_data)} документів (org_id: {org_id})..."
            )
            tasks = [self.client.get_doc_info(org_id, item) for item in raw_data]
            detailed_docs = await asyncio.gather(*tasks)

            enriched_docs = [
                self._enrich_doc_data(d, raw_item)
                for d, raw_item in zip(detailed_docs, raw_data)
                if d
            ]

            start_date = start.date()
            end_date = end.date()

            for item in enriched_docs:
                source_status = str(item.get("STATUS"))
                source_send_stt = str(item.get("SENDSTT"))

                if source_status == "3" or source_send_stt == "16":
                    continue

                doc_date_str = item.get("CRTDATE")
                doc_date = (
                    datetime.strptime(doc_date_str, "%d.%m.%Y %H:%M:%S")
                    if doc_date_str
                    else datetime.now()
                )

                if not (start_date <= doc_date.date() <= end_date):
                    continue

                all_normalized_docs.append(
                    {
                        "external_id": str(item.get("DOCID")),
                        "name": str(item.get("DOCNAME", "Первинний document")),
                        "edrpou": str(item.get("PARTNER_ERDPOU", "Невідомо")),
                        "company_name": str(item.get("PARTNER_NAME", "Невідомо")),
                        "date": doc_date,
                    }
                )

        self.logger.info(
            f"Синхронізацію завершено. Успішно нормалізовано всього: {len(all_normalized_docs)} шт. "
        )
        return all_normalized_docs

    async def fetch_reports_for_period(
        self, start: datetime, end: datetime
    ) -> list[dict]:
        period_str = (
            start.strftime("%d.%m.%Y %H:%M:%S"),
            end.strftime("%d.%m.%Y %H:%M:%S"),
        )
        self.logger.info(
            f"Старт синхронізації звітів за період: {period_str[0]} - {period_str[1]}"
        )

        org_ids = await self._init_org_ids()
        if not org_ids:
            return []

        all_normalized_reports = []

        for org_id in org_ids:
            self.logger.info(f"Запит звітів M.E.Doc для org_id: {org_id}")
            all_raw_reports = await self.client.get_reports(
                org_id=org_id, period=period_str
            )

            if not all_raw_reports:
                continue

            for item in all_raw_reports:
                if not item:
                    continue

                try:
                    all_normalized_reports.append(
                        {
                            "external_id": str(item.get("CODE")),
                            "name": str(item.get("NAME")),
                            "date": (
                                datetime.strptime(item["CRTDATE"], "%d.%m.%Y %H:%M:%S")
                                if item.get("CRTDATE")
                                else None
                            ),
                        }
                    )
                except Exception as e:
                    self.logger.error(
                        f"Помилка нормалізації звіту для org_id {org_id}: {e}"
                    )
                    continue

        self.logger.info(
            f"Синхронізацію звітів завершено. Разом нормалізовано: {len(all_normalized_reports)} шт."
        )
        return all_normalized_reports
