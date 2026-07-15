from datetime import datetime

from backend.database import db_helper
from backend.services.interfaces import BaseDocumentProvider
from backend.utils.vchasno.src.api_client import VchasnoClient

from backend.utils.vchasno.src.db_queries import (
    get_active_companies,
    get_doc_source_id,
    get_active_types_by_source,
)


class VchasnoAdapter(BaseDocumentProvider):

    def __init__(self, vchasno_client: VchasnoClient, logger):
        self.client = vchasno_client
        self.logger = logger

    def _check_doc(self, document_direction: str, request_direction: str) -> bool:
        if document_direction == "both":
            return True
        return document_direction == request_direction

    async def fetch_documents_for_period(
        self, start: datetime, end: datetime
    ) -> list[dict]:
        period_str = (
            start.strftime("%Y-%m-%d"),
            end.strftime("%Y-%m-%d"),
        )
        self.logger.info(
            f"Старт синхронізації Вчасно за період: {period_str[0]} - {period_str[1]}"
        )

        async with db_helper.session_factory() as session:
            companies = await get_active_companies(session)
            source_id = await get_doc_source_id(session)
            if not source_id:
                self.logger.error("Джерело 'Вчасно' не знайдене в базі даних.")
                return []
            types_by_source = await get_active_types_by_source(session, source_id)

        normalized_docs = []

        for company_id, token in companies.items():
            self.logger.info(f"Отримання вихідних документів для компанії {company_id}")
            out_docs = self._fetch_and_normalize(
                period_str, company_id, token, "out", types_by_source
            )
            normalized_docs.extend(out_docs)
            self.logger.info(f"Успішно оброблено вихідних документів: {len(out_docs)}")

            self.logger.info(f"Отримання вхідних документів для компанії {company_id}")
            in_docs = self._fetch_and_normalize(
                period_str, company_id, token, "in", types_by_source
            )
            normalized_docs.extend(in_docs)
            self.logger.info(f"Успішно оброблено вхідних документів: {len(in_docs)}")

        self.logger.info(
            f"Синхронізацію Вчасно завершено. Всього нормалізовано: {len(normalized_docs)} шт."
        )
        return normalized_docs

    def _fetch_and_normalize(
        self,
        period_str: tuple[str, str],
        company_id: int,
        token: str,
        direction: str,
        types_by_source: dict,
    ) -> list[dict]:
        if direction == "out":
            raw_docs = self.client.get_out_documents(period_str, token)
        else:
            raw_docs = self.client.get_in_documents(period_str, token)

        if not raw_docs:
            self.logger.warning(
                f"Документи за період {period_str[0]}-{period_str[1]} відсутні у провайдера Вчасно ({direction})"
            )
            return []

        normalized_batch = []
        skipped_count = 0

        for item in raw_docs:
            try:
                source_status = str(item.get("status"))
                if source_status == "7006":
                    skipped_count += 1
                    continue

                source_type = str(item.get("category"))
                types_by_source_value = types_by_source.get(source_type, {})

                current_direction = direction
                is_internal = item.get("is_internal")
                if is_internal is True or str(is_internal).lower() == "true":
                    current_direction = "internal"

                check = self._check_doc(
                    types_by_source_value.get("direction"), current_direction
                )
                if not check:
                    skipped_count += 1
                    continue

                date_created = item.get("date_created")
                if date_created:
                    date_created = datetime.fromisoformat(date_created)

                recipients_list = item.get("recipients", [])
                partner_edrpou = "Невідомо"
                partner_name = "Невідомо"

                if recipients_list:
                    for r in recipients_list:
                        r_edrpou = str(r.get("edrpou", ""))
                        if r_edrpou and int(r_edrpou) != company_id:
                            partner_edrpou = r_edrpou
                            partner_name = str(r.get("name", "Невідомо"))
                            break
                    if partner_edrpou == "Невідомо" and recipients_list:
                        partner_edrpou = str(
                            recipients_list[0].get("edrpou", "Невідомо")
                        )
                        partner_name = str(recipients_list[0].get("name", "Невідомо"))

                normalized_batch.append(
                    {
                        "external_id": str(item.get("id")),
                        "name": str(item.get("title", "Первинний документ")),
                        "edrpou": partner_edrpou,
                        "company_name": partner_name,
                        "date": date_created,
                    }
                )
            except Exception as e:
                self.logger.error(
                    f"Помилка обробки документа Вчасно ID {item.get('id')}: {e}"
                )
                continue

        if skipped_count > 0:
            self.logger.info(
                f"Відфільтровано та пропущено документів за статусом/напрямком: {skipped_count} шт."
            )

        return normalized_batch
