import re
import base64

# import zipfile
from pathlib import Path
import httpx

from backend.config.logger import Logger
from backend.database import db_helper
from backend.utils.base.reports import xml_to_pdf, get_accept_date
from backend.utils.medoc.src.api_client import MedocClient
from backend.utils.medoc.src.db_queries import get_ready_month_reports


class ReportMedocDownloader:
    def __init__(self, session, client, save_dir, logger):
        self.session = session
        self.client = client
        self.save_dir = Path(save_dir)
        self.logger = logger

    @staticmethod
    def sanitize_filename(filename, max_length=150):
        filename = re.sub(r'[\\/*?:"<>|]', "_", filename)
        if len(filename) > max_length:
            name_part = filename[: max_length - 4]
            ext_part = Path(filename).suffix
            return name_part + ext_part
        return filename

    async def run(self, year=None, month=None):
        self.logger.info(
            f"Запуск завантаження звітів M.E.Doc. Фільтр: рік={year}, місяць={month}"
        )
        reports = await get_ready_month_reports(self.session, year, month)

        if not reports:
            self.logger.info("Готових звітів для завантаження не знайдено")
            return

        for report in reports:
            try:
                await self.process_report(report)
            except Exception as e:
                self.logger.error(
                    f"Помилка при обробці звіту {getattr(report, 'id', 'unknown')}: {e}"
                )
                await self.session.rollback()

    async def process_report(self, report):
        report_id = report.id
        ext_ids_raw = report.external_ids
        doc_type_id = report.report_code_id
        doc_source_id = report.doc_source_id
        number = report.number
        date_ = report.date

        if not ext_ids_raw:
            return

        company = report.company
        if not company:
            self.logger.error(f"Не знайдено пов'язану компанію для звіту {report_id}")
            return

        org_res = await self.client.get_id_orgs(company.reg_number)
        if not org_res or not org_res.get("Value"):
            self.logger.error(
                f"Не вдалося отримати org_id для компанії {company.reg_number}"
            )
            return

        org_id = int(org_res["Value"])

        ext_ids = [eid.strip() for eid in ext_ids_raw.split(",") if eid.strip()]

        rel_path = f"{doc_type_id:03d}/{doc_source_id:02d}/{date_:%Y%m%d}/{number}/"
        db_prefix = f"{doc_type_id:03d}/{doc_source_id:02d}/{date_:%Y%m%d}/doc_num/"

        full_save_path = self.save_dir / rel_path
        full_save_path.mkdir(parents=True, exist_ok=True)

        # processed_files = []

        accept_date = None

        for eid in ext_ids:
            self.logger.info(f"Завантаження ID {eid} для звіту {report_id}")

            pdf_list = await self.client.get_report_pdf(org_id, eid)
            kvt_list = await self.client.get_report_kvt(org_id, eid)

            if not pdf_list:
                continue

            for pdf_item in pdf_list:
                pdf_bytes = base64.b64decode(pdf_item["File"])
                pdf_name = self.sanitize_filename(pdf_item["FileName"])

                pdf_file_path = full_save_path / pdf_name
                pdf_file_path.write_bytes(pdf_bytes)
                # processed_files.append(f"{db_prefix}{pdf_name}")

                for kvt in kvt_list:
                    if kvt.get("opertype") == 9:

                        if accept_date is None:
                            accept_date = get_accept_date(kvt["kvt_text"])

                        with open(
                            f"{full_save_path}/{kvt['filename']}", "w", encoding="utf-8"
                        ) as f:
                            f.write(kvt["kvt_text"])

                        pdf_path = f"{full_save_path}/{kvt['filename']}.pdf"
                        xml_to_pdf(kvt["kvt_text"], pdf_path)
                        break

                        # data_raw = xml_to_table_data(kvt["kvt_text"])
                        # data = clear_data(data_raw)
                        # dict_to_pdf(data, f"{full_save_path}/{kvt["filename"]}.pdf")

                # zip_name = f"{Path(pdf_name).stem}.zip"
                # zip_file_path = full_save_path / zip_name

                # with zipfile.ZipFile(zip_file_path, "w", zipfile.ZIP_DEFLATED) as zf:
                #     zf.writestr(pdf_name, pdf_bytes)
                #     for kvt in kvt_list:
                #         if kvt.get("opertype") == 9:
                #             k_fname = self.sanitize_filename(kvt["filename"])
                #
                #             data_raw = xml_to_table_data(kvt["kvt_text"])
                #             data = clear_data(data_raw)
                #             dict_to_pdf(data, f"{full_save_path}/{kvt["filename"]}.pdf")
                #
                #             zf.writestr(k_fname, kvt["kvt_text"])

                # processed_files.append(f"{db_prefix}{zip_name}")

        # if not processed_files:
        #     return
        #
        # full_file_paths = ";".join(processed_files)

        # if len(full_file_paths) > 512:
        #     self.logger.warning(
        #         f"Шляхи файлів занадто довгі для звіту {report_id}. Фільтрація..."
        #     )
        #     main_id = str(report.external_id)
        #     main_paths = [p for p in processed_files if main_id in p]
        #     report.file_path = (
        #         ";".join(main_paths) if main_paths else ";".join(processed_files[:2])
        #     )
        # else:
        #     report.file_path = full_file_paths

        report.file_path = db_prefix
        if accept_date:
            report.date_accept = accept_date

        report.status = "success"
        await self.session.commit()
        self.logger.info(f"Звіт {report_id} успішно завантажено")


async def main(request_creds, year=None, month=None):
    my_logger = Logger("MEDOC_REPORTS_DOWNLOADER").get_logger()

    async with httpx.AsyncClient(timeout=90.0) as http_client:
        medoc_client = MedocClient(http_client, request_creds)

        async with db_helper.session_factory() as session:
            downloader = ReportMedocDownloader(
                session=session,
                client=medoc_client,
                save_dir=request_creds["save_dir"],
                logger=my_logger,
            )
            await downloader.run(year=year, month=month)
