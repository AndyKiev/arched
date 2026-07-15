import asyncio
from datetime import datetime
from typing import Any

from backend.repositories.rosters import GlnRepository
from backend.services.interfaces import BaseDocumentProvider
from backend.utils.edin.src.edin_client import EdinClient


class EdinDocumentAdapter(BaseDocumentProvider):

    def __init__(self, edin_client: EdinClient, logger: Any, gln_repo: GlnRepository):
        self.client = edin_client
        self.logger = logger
        self.gln_repo = gln_repo
        self._company_cache = {}

    async def _get_partner_info(self, our_gln: str, partner_gln: str) -> dict:
        if partner_gln in self._company_cache:
            return self._company_cache[partner_gln]

        try:
            results = await self.client.get_external_identifiers(our_gln, partner_gln)
            if results and isinstance(results, list):
                data = results[0]
                edrpou = data.get("companyKpp")
                name = data.get("name")
                if edrpou and str(edrpou).strip() != "#":
                    info = {
                        "edrpou": str(edrpou).strip(),
                        "name": str(name).strip(),
                    }
                    self._company_cache[partner_gln] = info
                    return info
        except Exception as e:
            self.logger.error(
                f"❌ Помилка ідентифікації партнера {partner_gln} через {our_gln}: {e}"
            )

        return {"edrpou": "Невідомо", "name": f"Компанія GLN: {partner_gln}"}

    async def get_information(
        self, gln: str, period: tuple[datetime, datetime]
    ) -> list[dict]:
        main_data = []
        self.logger.info(
            f"[{gln}] Запит даних з API... ({period[0]:%Y-%m-%d} - {period[1]:%Y-%m-%d})"
        )
        try:
            out_data = await self.client.fetch_ttn(gln, "out", period)
            for item in out_data:
                item["direction"] = "out"
            main_data.extend(out_data)
            self.logger.info(f"[{gln}] Вихідних документів: {len(out_data)}")

            in_data = await self.client.fetch_ttn(gln, "in", period)
            for item in in_data:
                item["direction"] = "in"
            main_data.extend(in_data)
            self.logger.info(f"[{gln}] Вхідних документів: {len(in_data)}")
        except Exception as e:
            self.logger.error(f"[{gln}] Помилка при отриманні списку документів: {e}")
        return main_data

    async def fetch_documents_for_period(
        self, start: datetime, end: datetime
    ) -> list[dict]:
        gln_list = await self.gln_repo.get_all_active_glns()

        all_raw_data = []
        for current_gln in gln_list:
            raw_items = await self.get_information(current_gln, (start, end))
            for item in raw_items:
                item["_sync_gln"] = current_gln
            all_raw_data.extend(raw_items)

        normalized_docs = []
        for item in all_raw_data:
            current_sync_gln = item["_sync_gln"]
            extra = item.get("extraFields", {})
            consignor_uuid = extra.get("consignor_uuid")
            consignee_uuid = extra.get("consignee_uuid")

            partner_gln = (
                consignee_uuid if consignor_uuid == current_sync_gln else consignor_uuid
            )
            if not partner_gln:
                partner_gln = (
                    item.get("uuidReceiver")
                    if item.get("uuidSender") == current_sync_gln
                    else item.get("uuidSender")
                )

            partner_info = await self._get_partner_info(
                our_gln=current_sync_gln, partner_gln=partner_gln
            )

            normalized_docs.append(
                {
                    "external_id": item.get("doc_uuid"),
                    "name": f"{item.get('type', {}).get('description', 'ТТН')} № {item.get('docNumber', 'Б/Н')}",
                    "edrpou": partner_info["edrpou"],
                    "company_name": partner_info["name"],
                    "date": datetime.fromtimestamp(item.get("dateCreated")),
                }
            )

        return normalized_docs
