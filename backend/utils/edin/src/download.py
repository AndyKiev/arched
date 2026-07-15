from pathlib import Path
import httpx
from sqlalchemy import select
from sqlalchemy.orm import joinedload
from sqlalchemy.ext.asyncio import AsyncSession
from backend.config.logger import Logger
from backend.database import db_helper
from backend.models import Doc
from backend.models.rosters import DocSourcesSitesLink
from backend.utils.edin.src.db_queries import get_doc_source
from backend.utils.edin.src.edin_client import EdinClient


class EdinDownloader:
    def __init__(self, session: AsyncSession, client, request_creds: dict, logger):
        self.session = session
        self.client = client
        self.logger = logger
        self.request_creds = request_creds
        self.save_dir = request_creds.get("save_dir")
        self.formats = ["pdf", "zip"]

    async def run(self):
        total_processed = 0

        stmt = (
            select(Doc)
            .where(
                Doc.status == "ready",
                Doc.doc_source_id == 4,
            )
            .order_by(Doc.id)
        )
        results = await self.session.execute(stmt)
        documents = results.scalars().all()

        if not documents:
            self.logger.info("⚠️ Немає документів у статусі 'ready' для завантаження")
            return 0

        self.logger.info(f"Знайдено документів для завантаження: {len(documents)}")

        doc_source_id = await get_doc_source(self.session, "EDI_N")

        if not doc_source_id:
            self.logger.error("❌ Джерело 'EDI_N' не знайдене в базі даних")
            return 0

        for doc in documents:
            link_stmt = (
                select(DocSourcesSitesLink)
                .options(joinedload(DocSourcesSitesLink.gln))
                .where(
                    DocSourcesSitesLink.gln_id == doc.gln_id,
                    DocSourcesSitesLink.doc_source_id == doc_source_id,
                )
                .limit(1)
            )

            link_result = await self.session.execute(link_stmt)
            link = link_result.scalar_one_or_none()

            if not link or not link.gln:
                self.logger.error(
                    f"❌ Не знайдено активний GLN для документа {doc.doc_number}"
                )
                continue

            active_gln = link.gln.gln

            success = await self.process_document(doc, active_gln)
            if success:
                total_processed += 1
                self.logger.info(f"✅ Документ завантажено: {doc.doc_number}")

        self.logger.info(
            f"✅ Завантаження завершено. Успішно оброблено: {total_processed}"
        )
        return total_processed

    async def process_document(self, doc, gln):
        try:
            date_ = doc.date if doc.date else doc.date_created

            file_path_to_save = f"{doc.doc_type_id:03d}/{doc.doc_source_id:02d}/{date_:%Y%m%d}/{doc.number}/"
            file_path_to_db = (
                f"{doc.doc_type_id:03d}/{doc.doc_source_id:02d}/{date_:%Y%m%d}/doc_num/"
            )

            full_save_path = self.save_dir / file_path_to_save

            temp_contents = []

            for fmt in self.formats:
                content, actual_fmt = await self.client.get_document_body(
                    doc_uuid=doc.external_id, gln=gln, fmt=fmt
                )

                if not content or actual_fmt != fmt:
                    self.logger.warning(
                        f"⏭️ Скіп документа {doc.doc_number}: формат {fmt} недоступний."
                    )
                    return False

                temp_contents.append((content, actual_fmt))

            full_save_path.mkdir(parents=True, exist_ok=True)
            db_paths = []

            for content, fmt in temp_contents:
                filename = f"{doc.name}.{fmt}"
                target_file = full_save_path / filename
                target_file.write_bytes(content)
                db_paths.append(f"{file_path_to_db}{filename}")

            doc.file_path = ";".join(db_paths)
            doc.status = "success"
            await self.session.commit()
            return True

        except Exception as e:
            self.logger.error(f"❌ Помилка обробки документа ID {doc.id}: {e}")
            await self.session.rollback()
            return False


async def main(user_creds, request_creds):

    my_logger = Logger("EDIN_DOWNLOADER").get_logger()
    # proxy_url = EdinClient.get_proxy_url(user_creds)
    proxy_url = EdinClient.get_proxy_url()
    async with httpx.AsyncClient(
        proxy=proxy_url, timeout=httpx.Timeout(30.0, read=120.0)
    ) as http_client:
        edin_client = await EdinClient.create(
            http_client, user_creds, request_creds, my_logger
        )
        async with db_helper.session_factory() as session:
            downloader = EdinDownloader(session, edin_client, request_creds, my_logger)
            count = await downloader.run()
            return count
