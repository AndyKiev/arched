import json
import calendar
from datetime import datetime
from uuid import uuid4
import httpx
from sqlalchemy import select
from backend.database import db_helper
from backend.models.documents import Doc, DocAddition, DocDirection
from backend.models.rosters import (
    LegalEntity,
    Gln,
    Site,
    DocSourcesSitesLink,
)
from backend.utils.edin.src.db_queries import (
    get_doc_source,
    get_legal_entity,
    get_types_by_source,
    get_all_active_glns,
    get_gln_id_by_value,
    create_doc_site_link,
)
from backend.utils.edin.src.edin_client import EdinClient


class EdinService:
    def __init__(self, session, client, logger, period=None):
        self.session = session
        self.client = client
        self.logger = logger
        self.rejected_ids = {"8", "9", "14", "15", "16"}
        self._company_cache = {}
        self._gln_session_cache = {}
        self.period = period

    async def get_information(self, gln):
        main_data = []
        self.logger.info(f"[{gln}] Запит даних з API... {self.period}")
        try:
            out_data = await self.client.fetch_ttn(gln, "out", self.period)
            for item in out_data:
                item["direction"] = "out"
            main_data.extend(out_data)
            self.logger.info(f"[{gln}] Вихідних документів: {len(out_data)}")
            in_data = await self.client.fetch_ttn(gln, "in", self.period)
            for item in in_data:
                item["direction"] = "in"
            main_data.extend(in_data)
            self.logger.info(f"[{gln}] Вхідних документів: {len(in_data)}")
        except Exception as e:
            self.logger.error(f"[{gln}] Помилка при отриманні списку документів: {e}")
        return main_data

    # @staticmethod
    # def get_month_period(
    #     year: int = None, month: int = None
    # ) -> tuple[datetime, datetime]:
    #     now = datetime.now()
    #     y = year or now.year
    #     m = month or now.month
    #     start = datetime(y, m, 1, 0, 0, 0)
    #     last_day = calendar.monthrange(y, m)[1]
    #     end = datetime(y, m, last_day, 23, 59, 59)
    #     return (start, end)

    async def _get_our_company_info(self, gln: str) -> dict | None:
        if gln in self._company_cache:
            return self._company_cache[gln]
        try:
            data = await self.client.get_identifiers(gln)
            if not data:
                return None
            account = data.get("account", {})
            edrpou = account.get("kpp") or data.get("companyKpp")
            name = data.get("name") or account.get("name")
            if edrpou and str(edrpou).strip() != "#":
                info = {"edrpou": str(edrpou).strip(), "name": str(name).strip()}
                self._company_cache[gln] = info
                return info
        except Exception as e:
            self.logger.error(f"❌ Помилка ідентифікації власного GLN {gln}: {e}")
        return None

    async def _get_partner_info(self, our_gln: str, partner_gln: str) -> dict | None:
        if partner_gln in self._company_cache:
            return self._company_cache[partner_gln]
        try:
            results = await self.client.get_external_identifiers(our_gln, partner_gln)
            if results:
                data = results[0]
                edrpou = data.get("companyKpp")
                name = data.get("name")
                if edrpou and str(edrpou).strip() != "#":
                    info = {"edrpou": str(edrpou).strip(), "name": str(name).strip()}
                    self._company_cache[partner_gln] = info
                    return info
        except Exception as e:
            self.logger.error(
                f"❌ Помилка ідентифікації партнера {partner_gln} (через {our_gln}): {e}"
            )
        return None

    async def get_or_register_gln_complex(
        self, gln_str: str, current_sync_gln: str
    ) -> int | None:
        if gln_str in self._gln_session_cache:
            return self._gln_session_cache[gln_str]

        gln_id = await get_gln_id_by_value(self.session, gln_str)

        if not gln_id:
            self.logger.info(f"Реєстрація нового GLN: {gln_str}")
            info = await self.client.get_external_identifiers(current_sync_gln, gln_str)
            if info and isinstance(info, list):
                info = info[0]

            new_gln = Gln(gln=gln_str, is_active=False)
            self.session.add(new_gln)
            await self.session.flush()

            self._gln_session_cache[gln_str] = new_gln.id

            if not info or info.get("companyKpp") == "#":
                self.logger.warning(
                    f"⚠️ GLN {gln_str} зареєстровано без детальних даних (API)"
                )
                return new_gln.id

            edrpou = str(info.get("companyKpp", "")).strip()
            name = str(info.get("name", f"Компанія {gln_str}")).strip()

            le_obj = await get_legal_entity(self.session, edrpou)
            if not le_obj:
                le_obj = LegalEntity(
                    name=info.get("account", {}).get("name") or name,
                    reg_number=edrpou,
                    is_auchan=(edrpou == "35442481"),
                    activated=1,
                    method="auto",
                )
                self.session.add(le_obj)
                await self.session.flush()

            if le_obj.is_auchan:
                new_site = Site(code=gln_str, name=name, short_name=name[:5].upper())
                self.session.add(new_site)
                await self.session.flush()

                new_link = DocSourcesSitesLink(
                    site_id=new_site.id,
                    gln_id=new_gln.id,
                    auchan_legal_entity_id=le_obj.id,
                    doc_source_id=4,
                )
                self.session.add(new_link)
                await self.session.flush()
                self.logger.info(f"Зареєстровано наш сайт: {name}")
            else:
                self.logger.info(f"Зареєстровано партнера: {name}")

            return new_gln.id

        self._gln_session_cache[gln_str] = gln_id
        return gln_id

    async def sync_ttn(
        self,
        glns: list = None,
        auchan_gln: str = "4823090100001",
        period: tuple[datetime, datetime] = None,
    ):
        self.logger.info(f"Початок синхронізації. Основний GLN: {auchan_gln}")
        auchan_info = await self._get_our_company_info(auchan_gln)
        if not auchan_info:
            self.logger.error(
                f"❌ Критична помилка: Не вдалося отримати інфо про Ашан ({auchan_gln})"
            )
            return 0

        source_id = await get_doc_source(self.session, "EDI_N")
        le_auchan = await get_legal_entity(self.session, auchan_info["edrpou"])
        if not le_auchan:
            self.logger.error(
                f"❌ Критична помилка: Юр. особа Ашан {auchan_info['edrpou']} не знайдена в БД"
            )
            return 0

        le_auchan_id = le_auchan.id
        types_by_source = await get_types_by_source(self.session, source_id, "both")
        types_mapping = {str(obj.external_code): obj for obj in types_by_source}

        query_uuid = await self.session.execute(select(Doc.external_id, Doc.id))
        uuid_to_id = {row[0]: row[1] for row in query_uuid.all()}

        query_nums = await self.session.execute(select(Doc.doc_number, Doc.id))
        num_to_id = {row[0]: row[1] for row in query_nums.all()}

        unique_raw_items = {}

        for gln in glns:
            raw_items = await self.get_information(gln)
            if not raw_items:
                continue
            for item in raw_items:
                doc_uuid = item.get("doc_uuid")
                d_num = item.get("docNumber")
                d_date = item.get("docDate")
                created_at = item.get("dateCreated", 0)

                ttn_key = f"{d_num}_{d_date}"

                if ttn_key in unique_raw_items:
                    existing_item, gln_list = unique_raw_items[ttn_key]
                    if gln not in gln_list:
                        gln_list.append(gln)
                    if created_at > existing_item.get("dateCreated", 0):
                        unique_raw_items[ttn_key] = (item, gln_list)
                else:
                    unique_raw_items[ttn_key] = (item, [gln])

        total_processed_count = 0
        self.logger.info(
            f"Знайдено унікальних документів для обробки: {len(unique_raw_items)}"
        )

        for ttn_key, (item, gln_list) in unique_raw_items.items():
            doc_uuid = str(item.get("doc_uuid"))
            d_num = item.get("docNumber", "Unknown")

            existing_id = uuid_to_id.get(doc_uuid) or num_to_id.get(d_num)

            try:
                async with self.session.begin_nested():
                    self.logger.debug(
                        f"DEBUG JSON [{d_num}] (GLNs: {gln_list}): "
                        f"{json.dumps(item, ensure_ascii=False)}"
                    )

                    extra = item.get("extraFields", {})
                    consignor_uuid = extra.get("consignor_uuid")
                    consignee_uuid = extra.get("consignee_uuid")

                    s_gln_id = await self.get_or_register_gln_complex(
                        consignor_uuid or item.get("uuidSender"), gln_list[0]
                    )
                    r_gln_id = await self.get_or_register_gln_complex(
                        consignee_uuid or item.get("uuidReceiver"), gln_list[0]
                    )

                    if existing_id:
                        self.logger.info(
                            f" Документ {d_num} уже є в БД, оновлюємо зв'язки..."
                        )
                        await create_doc_site_link(
                            self.session, existing_id, s_gln_id, r_gln_id
                        )
                        continue

                    self.logger.info(f" Обробка документа {d_num}...")
                    doc_data = await self._transform(
                        item, source_id, le_auchan_id, types_mapping
                    )
                    if not doc_data:
                        self.logger.warning(
                            f"⏭️ [{d_num}] Скіп: невідомий тип документа"
                        )
                        continue

                    if s_gln_id is None or r_gln_id is None:
                        self.logger.error(f"❌ [{d_num}] Помилка GLN ID")
                        continue

                    partner_gln = (
                        consignee_uuid
                        if consignor_uuid == gln_list[0]
                        else consignor_uuid
                    )
                    if not partner_gln:
                        partner_gln = (
                            item.get("uuidReceiver")
                            if item.get("uuidSender") == gln_list[0]
                            else item.get("uuidSender")
                        )

                    partner_info = await self._get_partner_info(
                        gln_list[0], partner_gln
                    )

                    if not partner_info:
                        self.logger.warning(
                            f"⚠️ [{d_num}] Скіп: немає інфо про партнера {partner_gln}"
                        )
                        continue

                    partner_le = await get_legal_entity(
                        self.session, partner_info["edrpou"]
                    )
                    if not partner_le:
                        partner_le = LegalEntity(
                            name=partner_info["name"],
                            reg_number=partner_info["edrpou"],
                            is_auchan=False,
                            activated=1,
                            method="auto",
                        )
                        self.session.add(partner_le)
                        await self.session.flush()

                    new_doc_data = doc_data["document"]
                    if partner_le.id == le_auchan_id:
                        new_doc_data["direction"] = "internal"

                    new_doc = Doc(**new_doc_data)
                    new_doc.gln_id = await get_gln_id_by_value(
                        self.session, gln_list[0]
                    )

                    m_auchan = await self.session.merge(le_auchan, load=False)
                    new_doc.legal_entities.append(m_auchan)

                    if partner_le.id != m_auchan.id:
                        new_doc.legal_entities.append(partner_le)

                    self.session.add(new_doc)
                    await self.session.flush()

                    await create_doc_site_link(
                        self.session, new_doc.id, s_gln_id, r_gln_id
                    )

                    s_dir_id = (
                        le_auchan_id if partner_gln == consignee_uuid else partner_le.id
                    )
                    r_dir_id = (
                        partner_le.id if partner_gln == consignee_uuid else le_auchan_id
                    )

                    self.session.add(
                        DocDirection(
                            doc_id=new_doc.id,
                            sender_id=s_dir_id,
                            receiver_id=r_dir_id,
                        )
                    )

                    add_data = doc_data["doc_addition"]
                    add_data["doc_id"] = new_doc.id
                    self.session.add(DocAddition(**add_data))

                    total_processed_count += 1
                    self.logger.info(f"✅ [{d_num}] Успішно збережено")

            except Exception as e:
                self.logger.error(f"❌ [{d_num}] Критична помилка при збереженні: {e}")
                continue

        await self.session.commit()
        self.logger.info(
            f"Синхронізацію завершено. Додано нових: {total_processed_count}"
        )
        return total_processed_count

    async def _transform(self, item, source_id, auchan_id, types_mapping):
        direction = item.get("direction")
        doc_number = item.get("docNumber")
        extra = item.get("extraFields", {})
        sub_status = str(extra.get("sub_status_id", "0"))
        source_type = str(item.get("type", {}).get("type"))
        config = types_mapping.get(source_type)
        if not config:
            self.logger.warning(
                f"⚠️ Тип документа '{source_type}' ({item.get('type', {}).get('description')}) не прописаний у базі для джерела {source_id}"
            )
            return None

        status = (
            "ready"
            if sub_status == str(config.external_status)
            else ("rejected" if sub_status in self.rejected_ids else "waiting")
        )

        new_doc_payload = {
            "number": str(uuid4()),
            "status": status,
            "upload_method": "api",
            "direction": direction,
            "external_id": str(item.get("doc_uuid")),
            "doc_number": doc_number,
            "name": f"{item.get('type', {}).get('description')} № {doc_number}",
            "date": (
                datetime.fromtimestamp(item["docDate"]) if item.get("docDate") else None
            ),
            "doc_source_id": source_id,
            "doc_type_id": config.doc_type_id,
            "auchan_legal_entity_id": auchan_id,
            "date_created": (
                datetime.fromtimestamp(item["dateCreated"])
                if item.get("dateCreated")
                else None
            ),
        }

        addition_payload = {
            "status": sub_status,
            "type": item.get("type", {}).get("title"),
            "amount": extra.get("summ"),
            "date_delivered": (
                datetime.fromtimestamp(item["dateChanged"])
                if item.get("dateChanged")
                else None
            ),
            "date_finished": (
                datetime.fromtimestamp(int(extra.get("ttn_finished_date")))
                if extra.get("ttn_finished_date")
                and str(extra.get("ttn_finished_date")).isdigit()
                else None
            ),
            "is_archived": bool(item.get("is_archive")),
            "parent": extra.get("parent_doc_uuid"),
            "children": str(item.get("chain", {}).get("childs", [])),
        }
        return {"document": new_doc_payload, "doc_addition": addition_payload}


async def main(user_creds, request_creds):
    from backend.config.logger import Logger

    my_logger = Logger("EDIN_SYNC").get_logger()
    proxy_url = EdinClient.get_proxy_url()

    # proxy_url = EdinClient.get_local_proxy_url(user_creds)

    async with httpx.AsyncClient(proxy=proxy_url, timeout=30.0) as http_client:
        edin_client = await EdinClient.create(
            http_client, user_creds, request_creds, my_logger
        )
        async with db_helper.session_factory() as session:
            glns = await get_all_active_glns(session)
            service = EdinService(session, edin_client, my_logger)
            count = await service.sync_ttn(glns=glns)
            my_logger.info(f"✅ Синхронізація завершена. Кількість: {count}")
