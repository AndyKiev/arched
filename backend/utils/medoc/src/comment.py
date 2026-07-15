import time
import httpx

from backend.config.logger import Logger
from backend.database import db_helper
from backend.utils.medoc.src.api_client import MedocClient
from backend.utils.medoc.src.db_queries import (
    get_reports,
    create_report_comment,
)


class MedocComment:
    def __init__(self, session, client, logger):
        self.session = session
        self.client = client
        self.logger = logger
        self._org_ids_cache = {}

    async def run(self):
        self.logger.info("Запуск завантаження коментарів(приміток) M.E.Doc")
        reports = await get_reports(self.session, 3)

        if not reports:
            self.logger.info("Немає готових коментарів(приміток) для завантаження")
            return

        self._org_ids_cache.clear()

        for rep in reports:
            company_le = getattr(rep, "company", None) or getattr(
                rep, "auchan_legal_entity", None
            )
            if not company_le:
                self.logger.error(f"Не знайдено пов'язану компанію для звіту {rep.id}")
                continue

            reg_num = company_le.reg_number

            if reg_num not in self._org_ids_cache:
                org_res = await self.client.get_id_orgs(reg_num)
                if not org_res or not org_res.get("Value"):
                    self.logger.error(
                        f"Не вдалося отримати org_id для ЄДРПОУ {reg_num}"
                    )
                    continue
                self._org_ids_cache[reg_num] = int(org_res["Value"])

            org_id = self._org_ids_cache[reg_num]

            response = await self.client.get_doc_info_small(
                org_id, {"cardcode": int(rep.external_id)}
            )

            comment = response.get("NOTATION")
            if comment:
                user = response.get("CRTUNAME")
                await create_report_comment(
                    self.session, {"comment": comment, "user": user, "id": rep.id}
                )
                self.logger.info(
                    f"Коментар завантажено. Звіт id {rep.id}, користувач {user} коментар {comment}"
                )
            await self.session.commit()


async def main(request_creds):

    start_time = time.perf_counter()
    my_logger = Logger("MEDOC_SERVICE").get_logger()

    async with httpx.AsyncClient(timeout=300.0) as http_client:
        medoc_client = MedocClient(http_client, request_creds)

        async with db_helper.session_factory() as session:
            comment = MedocComment(session, medoc_client, my_logger)
            await comment.run()

    elapsed = time.perf_counter() - start_time
    my_logger.info(f"Завершено. {elapsed}")
