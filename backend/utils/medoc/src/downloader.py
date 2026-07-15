import base64
import io
import zipfile
from pathlib import Path
import httpx
from pypdf import PdfWriter
from backend.config.logger import Logger
from backend.database import db_helper
from backend.utils.medoc.src.api_client import MedocClient
from backend.utils.medoc.src.db_queries import get_ready_documents


class MedocDownloader:
    def __init__(self, session, client, save_dir, logger):
        self.session = session
        self.client = client
        self.save_dir = Path(save_dir)
        self.logger = logger
        self._org_ids_cache = {}

    @staticmethod
    def extract_main_name(appendix_list, default_name):
        found_name = None
        for item in appendix_list:
            fname = item.get("fileName", "")
            if fname.lower().endswith((".doc", ".docx")):
                return Path(fname).stem
            if not found_name and fname.lower().endswith(".pdf"):
                found_name = Path(fname).stem
        return found_name or default_name

    @staticmethod
    def create_merged_pdf(pdf_data_list):
        merger = PdfWriter()
        for item in pdf_data_list:
            file_content = item.get("File")
            if file_content:
                content = base64.b64decode(file_content)
                merger.append(io.BytesIO(content))
        pdf_buffer = io.BytesIO()
        merger.write(pdf_buffer)
        return pdf_buffer.getvalue()

    def create_zip_archive(self, appendix_list):
        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zf:
            for item in appendix_list:
                orig_fname = item.get("fileName")
                raw_data = item.get("data")

                if raw_data and orig_fname:
                    file_bytes = base64.b64decode(raw_data)
                    zf.writestr(orig_fname, file_bytes)

                sign_info = item.get("sign")
                if sign_info and sign_info.get("dataWithSign"):
                    p7s_bytes = base64.b64decode(sign_info["dataWithSign"])
                    p7s_fname = f"{Path(orig_fname).stem}.p7s"
                    zf.writestr(p7s_fname, p7s_bytes)

        return zip_buffer.getvalue()

    async def run(self):
        self.logger.info("Запуск завантаження документів M.E.Doc")
        documents = await get_ready_documents(self.session, 3)

        if not documents:
            self.logger.info("Немає готових документів для завантаження")
            return

        self._org_ids_cache.clear()

        for doc in documents:
            try:
                await self.process_document(doc)
            except Exception as e:
                self.logger.error(f"Помилка обробки документа {doc.id}: {e}")
                await self.session.rollback()

    async def process_document(self, doc):
        company_le = doc.auchan_legal_entity
        if not company_le:
            self.logger.error(f"Не знайдено пов'язану компанію для документа {doc.id}")
            return

        reg_num = company_le.reg_number

        if reg_num not in self._org_ids_cache:
            org_res = await self.client.get_id_orgs(reg_num)
            if not org_res or not org_res.get("Value"):
                self.logger.error(f"Не вдалося отримати org_id для ЄДРПОУ {reg_num}")
                return
            self._org_ids_cache[reg_num] = int(org_res["Value"])

        org_id = self._org_ids_cache[reg_num]

        pdf_data = await self.client.get_doc_pdf(org_id, doc.external_id)
        appendices = await self.client.get_doc_appendix(org_id, doc.external_id)

        if not pdf_data or not appendices:
            self.logger.warning(f"Відсутні дані для документа {doc.id}")
            return

        file_display_name = self.extract_main_name(appendices, doc.doc_number)
        merged_pdf_bytes = self.create_merged_pdf(pdf_data)
        zip_bytes = self.create_zip_archive(appendices)

        date_ = doc.date if doc.date else doc.date_created
        rel_path = f"{doc.doc_type_id:03d}/{doc.doc_source_id:02d}/{date_:%Y%m%d}/{doc.number}/"
        db_prefix = (
            f"{doc.doc_type_id:03d}/{doc.doc_source_id:02d}/{date_:%Y%m%d}/doc_num/"
        )

        full_save_path = self.save_dir / rel_path
        full_save_path.mkdir(parents=True, exist_ok=True)

        pdf_file = f"{file_display_name}.pdf"
        zip_file = f"{file_display_name}.zip"

        (full_save_path / pdf_file).write_bytes(merged_pdf_bytes)
        (full_save_path / zip_file).write_bytes(zip_bytes)

        doc.file_path = f"{db_prefix}{pdf_file};{db_prefix}{zip_file}"
        doc.name = file_display_name
        doc.status = "success"

        await self.session.commit()
        self.logger.info(f"Документ {doc.id} успішно оброблено")


async def main(request_creds):
    my_logger = Logger("MEDOC_DOWNLOADER").get_logger()

    async with httpx.AsyncClient(timeout=60.0) as http_client:
        medoc_client = MedocClient(http_client, request_creds)

        async with db_helper.session_factory() as session:
            downloader = MedocDownloader(
                session=session,
                client=medoc_client,
                save_dir=request_creds["save_dir"],
                logger=my_logger,
            )
            await downloader.run()
