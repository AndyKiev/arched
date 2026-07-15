import io
from datetime import datetime
import httpx
import pandas as pd
from sqlalchemy import select
from enum import Enum

from backend.models.rosters import Reconciliation, DiscrepancyDetail
from backend.models.documents import DocTypesBySource, DocSource
from backend.repositories.documents import DocRepository
from backend.repositories.reports import (
    ReportCodeRepository,
    ReportNameRepository,
    ReportRepository,
)
from backend.repositories.rosters import (
    DocSourceRepository,
    ReconciliationRepository,
    DiscrepancyDetailRepository,
    DiscrepancyTypeRepository,
)
from backend.schemas.rosters import (
    ProviderStat,
    ReconciliationSummaryResponse,
    SummaryBlock,
)
from backend.services.base_service import BaseService
from backend.services.interfaces import BaseReportProvider, ReconciliationStrategy
from backend.utils.base.constants import UNIFIED_REPORTS_MAP
from backend.utils.base.provider_factory import ProviderFactory


class DicrepancyTypeEnum(Enum):
    DOCUMENT = 1
    REPORT = 21
    DOC_TYPES_SYNC = 2
    REPORT_CODES = 4
    REPORT_NAMES = 3


class ReportStrategyValidationMixin:
    async def _validate_report_provider(
        self, service: "ReconciliationService", doc_source: DocSource
    ) -> BaseReportProvider:
        provider_adapter = await service.provider_factory.get_document_provider(
            doc_source
        )

        if not isinstance(provider_adapter, BaseReportProvider):
            raise ValueError(
                f"Провайдер '{doc_source.name}' не підтримує роботу зі звітами. "
                f"Ця звірка доступна лише для сервісів, що реалізують роботу зі звітами (наприклад, МеДок)."
            )
        return provider_adapter


class DocumentReconciliationStrategy(ReconciliationStrategy):
    async def execute(
        self,
        service: "ReconciliationService",
        doc_source: DocSource,
        period_start: datetime | None,
        period_end: datetime | None,
        excel_file: bytes | None = None,
    ) -> tuple[list[DiscrepancyDetail], int]:
        if not period_start or not period_end:
            raise ValueError(
                "Для звірки документів обов'язково потрібно вказати період."
            )

        provider_adapter = await service.provider_factory.get_document_provider(
            doc_source
        )
        provider_docs = await provider_adapter.fetch_documents_for_period(
            period_start, period_end
        )

        local_docs = await service.doc_repo.get_by_period(
            period_start, period_end, doc_source.id
        )
        local_uuids = {doc.external_id for doc in local_docs}

        detected_errors = []
        seen_external_ids = set()

        for item in provider_docs:
            ext_id = service._clean_id(item["external_id"])
            if ext_id not in local_uuids and ext_id not in seen_external_ids:
                detail = DiscrepancyDetail(
                    reconciliation_id=None,
                    doc_source_id=doc_source.id,
                    external_id=ext_id,
                    item_name=item.get("name"),
                    legal_entity_reg_number=item.get("edrpou", None),
                    legal_entity_name=item.get("company_name", None),
                    provider_upload_date=item["date"],
                )
                detected_errors.append(detail)
                seen_external_ids.add(ext_id)

        return detected_errors, len(provider_docs)


class ReportReconciliationStrategy(
    ReconciliationStrategy, ReportStrategyValidationMixin
):
    async def execute(
        self,
        service: "ReconciliationService",
        doc_source: DocSource,
        period_start: datetime | None,
        period_end: datetime | None,
        excel_file: bytes | None = None,
    ) -> tuple[list[DiscrepancyDetail], int]:
        if not period_start or not period_end:
            raise ValueError("Для звірки звітів обов'язково потрібно вказати період.")

        provider_adapter = await self._validate_report_provider(service, doc_source)
        provider_reports = await provider_adapter.fetch_reports_for_period(
            period_start, period_end
        )

        local_reports = await service.report_repo.get_by_period(
            period_start, period_end, doc_source.id
        )
        local_uuids = {rep.external_id for rep in local_reports}

        detected_errors = []
        seen_external_ids = set()

        for item in provider_reports:
            ext_id = service._clean_id(item["external_id"])
            if ext_id not in local_uuids and ext_id not in seen_external_ids:
                detail = DiscrepancyDetail(
                    reconciliation_id=None,
                    doc_source_id=doc_source.id,
                    external_id=ext_id,
                    item_name=item.get("name"),
                    legal_entity_reg_number=item.get("edrpou", None),
                    legal_entity_name=item.get("company_name", None),
                    provider_upload_date=item["date"],
                )
                detected_errors.append(detail)
                seen_external_ids.add(ext_id)

        return detected_errors, len(provider_reports)


class DocTypesReconciliationStrategy(ReconciliationStrategy):
    async def execute(
        self,
        service: "ReconciliationService",
        doc_source: DocSource,
        period_start: datetime | None,
        period_end: datetime | None,
        excel_file: bytes | None = None,
    ) -> tuple[list[DiscrepancyDetail], int]:
        if not excel_file:
            raise ValueError("Для звірки типів документів необхідно надати Excel файл.")

        provider_name = doc_source.name.strip().upper()

        try:
            df = pd.read_excel(
                io.BytesIO(excel_file), engine="openpyxl", sheet_name="типи документів"
            )
            df.columns = [str(col).strip() for col in df.columns]
        except Exception as e:
            raise RuntimeError(f"Не вдалося завантажити Excel Таблицю: {e}")

        doc_type_col = "Типи документів"
        if doc_type_col not in df.columns:
            raise ValueError(f"Колонка '{doc_type_col}' відсутня у Excel Таблиці.")

        matched_provider_col = None
        for col in df.columns:
            if col.upper() == provider_name:
                matched_provider_col = col
                break

        if not matched_provider_col:
            raise ValueError(
                f"Колонка для провайдера '{doc_source.name}' не знайдена у Excel Таблиці. "
                f"Доступні колонки: {list(df.columns)}"
            )

        session = service.doc_repo.session
        query = await session.execute(
            select(DocTypesBySource).where(
                DocTypesBySource.doc_source_id == doc_source.id
            )
        )
        rows = query.scalars().all()

        db_types = {
            row.external_name: row.activated for row in rows if row.external_name
        }
        detected_errors = []
        total_checked = 0

        for idx, row in df.iterrows():
            doc_name = str(row[doc_type_col]).strip()
            if not doc_name or doc_name == "nan" or doc_name == "":
                continue

            total_checked += 1
            cell_value = row[matched_provider_col]
            is_checked_in_table = (
                cell_value.strip().upper() in ["TRUE", "+"]
                if isinstance(cell_value, str)
                else bool(cell_value)
            )

            expected_activated = 1 if is_checked_in_table else 0
            db_activated = db_types.get(doc_name)

            is_discrepancy = False
            if db_activated is None:
                if expected_activated == 1:
                    is_discrepancy = True
            elif db_activated != expected_activated:
                is_discrepancy = True

            if is_discrepancy:
                detail = DiscrepancyDetail(
                    reconciliation_id=None,
                    doc_source_id=doc_source.id,
                    external_id=f"type_diff_{idx}_{doc_source.id}",
                    item_name=doc_name,
                    legal_entity_reg_number=None,
                    legal_entity_name=None,
                    provider_upload_date=None,
                )
                detected_errors.append(detail)

        return detected_errors, total_checked


class ReportCodesReconciliationStrategy(
    ReconciliationStrategy, ReportStrategyValidationMixin
):
    async def execute(
        self,
        service: "ReconciliationService",
        doc_source: DocSource,
        period_start: datetime | None,
        period_end: datetime | None,
        excel_file: bytes | None = None,
    ) -> tuple[list[DiscrepancyDetail], int]:
        await self._validate_report_provider(service, doc_source)

        if not excel_file:
            raise ValueError("Для звірки кодів звітів необхідно надати Excel файл.")

        try:
            df = pd.read_excel(
                io.BytesIO(excel_file), engine="openpyxl", sheet_name="коди звітів"
            )
            df.columns = [str(col).strip() for col in df.columns]
        except Exception as e:
            raise RuntimeError(f"Не вдалося завантажити Excel Таблицю: {e}")

        db_codes_rows = await service.report_code_repo.get_all()
        db_codes = {row.code.strip() for row in db_codes_rows if row.code}

        detected_errors = []
        total_checked = 0

        for idx, row in df.iterrows():
            report_code = str(row.iloc[0]).strip()
            if not report_code or report_code == "nan" or report_code == "":
                continue

            total_checked += 1
            if report_code not in db_codes:
                detail = DiscrepancyDetail(
                    reconciliation_id=None,
                    doc_source_id=doc_source.id,
                    external_id=idx,
                    item_name=report_code,
                    legal_entity_reg_number=None,
                    legal_entity_name=None,
                    provider_upload_date=None,
                )
                detected_errors.append(detail)

        return detected_errors, total_checked


class ReportNameReconciliationStrategy(
    ReconciliationStrategy, ReportStrategyValidationMixin
):
    async def execute(
        self,
        service: "ReconciliationService",
        doc_source: DocSource,
        period_start: datetime | None,
        period_end: datetime | None,
        excel_file: bytes | None = None,
    ) -> tuple[list[DiscrepancyDetail], int]:
        await self._validate_report_provider(service, doc_source)
        if not excel_file:
            raise ValueError("Для звірки назв звітів необхідно надати Excel файл.")

        try:
            df = pd.read_excel(
                io.BytesIO(excel_file), engine="openpyxl", sheet_name="назва звітів"
            )
            df.columns = [str(col).strip() for col in df.columns]
        except Exception as e:
            raise RuntimeError(f"Не вдалося завантажити Excel Таблицю: {e}")

        db_names_rows = await service.report_name_repo.get_all()
        db_names = {row.name for row in db_names_rows if row.name}

        detected_errors = []
        total_checked = 0

        for idx, row in df.iterrows():
            raw_report_name = str(row.iloc[1]).strip()
            if not raw_report_name or raw_report_name.lower() in ["nan", "null", ""]:
                continue

            total_checked += 1
            target_name = UNIFIED_REPORTS_MAP.get(raw_report_name, raw_report_name)

            if target_name not in db_names:
                detail = DiscrepancyDetail(
                    reconciliation_id=None,
                    doc_source_id=doc_source.id,
                    external_id=idx,
                    item_name=target_name,
                    legal_entity_reg_number=None,
                    legal_entity_name=None,
                    provider_upload_date=None,
                )
                detected_errors.append(detail)

        return detected_errors, total_checked


class ReconciliationService(BaseService):

    def __init__(
        self,
        reco_repo: ReconciliationRepository,
        detail_repo: DiscrepancyDetailRepository,
        discrepancy_type_repo: DiscrepancyTypeRepository,
        doc_source_repo: DocSourceRepository,
        provider_factory: ProviderFactory,
        doc_repo: DocRepository,
        report_repo: ReportRepository,
        report_code_repo: ReportCodeRepository,
        report_name_repo: ReportNameRepository,
    ):
        self.reco_repo = reco_repo
        self.detail_repo = detail_repo
        self.discrepancy_type_repo = discrepancy_type_repo
        self.doc_source_repo = doc_source_repo
        self.provider_factory = provider_factory

        self.doc_repo = doc_repo
        self.report_repo = report_repo
        self.report_code_repo = report_code_repo
        self.report_name_repo = report_name_repo

        self._strategies = {
            DicrepancyTypeEnum.DOCUMENT.value: DocumentReconciliationStrategy(),
            DicrepancyTypeEnum.REPORT.value: ReportReconciliationStrategy(),
            DicrepancyTypeEnum.DOC_TYPES_SYNC.value: DocTypesReconciliationStrategy(),
            DicrepancyTypeEnum.REPORT_CODES.value: ReportCodesReconciliationStrategy(),
            DicrepancyTypeEnum.REPORT_NAMES.value: ReportNameReconciliationStrategy(),
        }

    def _clean_id(self, raw_id: any) -> str:
        if raw_id is None:
            return ""
        id_str = str(raw_id).strip()
        try:
            if "." in id_str:
                return str(int(float(id_str)))
            return str(id_str)
        except (ValueError, TypeError):
            return id_str

    async def _create_reconciliation_record(
        self,
        doc_source_id: int,
        discrepancy_type_id: int,
        user_id: int,
        period_start: datetime | None,
        period_end: datetime | None,
        detected_errors: list[DiscrepancyDetail],
        total_checked: int,
    ) -> Reconciliation:
        reconciliation_instance = Reconciliation(
            doc_source_id=doc_source_id,
            discrepancy_type_id=discrepancy_type_id,
            user_id=user_id,
            period_start=period_start or datetime.now(),
            period_end=period_end or datetime.now(),
            discrepancies_count=len(detected_errors),
            total_checked=total_checked,
        )
        reco = await self.reco_repo.create(reconciliation_instance)

        if detected_errors:
            for detail in detected_errors:
                detail.reconciliation_id = reco.id
            await self.detail_repo.mass_create(detected_errors)

        return await self.reco_repo.get_by_id(reco.id)

    async def run_reconciliation(
        self,
        doc_source_id: int,
        discrepancy_type_id: int,
        user_id: int,
        period_start: datetime | None = None,
        period_end: datetime | None = None,
        excel_file: bytes | None = None,
    ) -> Reconciliation:
        doc_source = await self.doc_source_repo.get_by_id(doc_source_id)
        if not doc_source:
            raise ValueError(f"Джерело документів з ID {doc_source_id} не знайдене")

        discrepancy_type = await self.discrepancy_type_repo.get_by_id(
            discrepancy_type_id
        )
        if not discrepancy_type:
            raise ValueError(
                f"Тип розбіжності з ID {discrepancy_type_id} не знайдено в базі"
            )

        strategy = self._strategies.get(discrepancy_type.id)
        if not strategy:
            raise ValueError(
                f"Для типу розбіжності '{discrepancy_type.name}' не налаштовано алгоритм обробки. "
                "Будь ласка, зверніться до адміністратора."
            )

        detected_errors, total_checked = await strategy.execute(
            service=self,
            doc_source=doc_source,
            period_start=period_start,
            period_end=period_end,
            excel_file=excel_file,
        )

        return await self._create_reconciliation_record(
            doc_source_id=doc_source.id,
            discrepancy_type_id=discrepancy_type_id,
            user_id=user_id,
            period_start=period_start,
            period_end=period_end,
            detected_errors=detected_errors,
            total_checked=total_checked,
        )

    async def get_reconciliation_by_id(self, reconciliation_id: int):
        reco = await self.reco_repo.get_by_id(reconciliation_id)
        if not reco:
            raise ValueError(f"Картку звірки з ID {reconciliation_id} не знайдено")
        return reco

    async def get_reconciliation_details(self, reconciliation_id: int):
        reco_exists = await self.reco_repo.get_by_id(reconciliation_id)
        if not reco_exists:
            raise ValueError(f"Звірку з ID {reconciliation_id} не знайдено")
        return await self.detail_repo.get_all_by_reconciliation(reconciliation_id)

    async def get_discrepancy_types(self):
        return await self.discrepancy_type_repo.get_all()

    async def get_global_summary(self) -> ReconciliationSummaryResponse:
        raw_metrics = await self.reco_repo.get_global_metrics_by_providers()

        global_total_requests = sum(
            row.total_requests for row in raw_metrics if row.total_requests
        )
        global_total_checked = sum(
            row.total_checked for row in raw_metrics if row.total_checked
        )
        global_total_discrepancies = sum(
            row.total_discrepancies for row in raw_metrics if row.total_discrepancies
        )
        global_total_matches = global_total_checked - global_total_discrepancies

        def format_pct(value: int, total: int) -> str:
            if total == 0:
                return "0%"
            pct = (value / total) * 100
            rounded = round(pct)

            if value > 0 and rounded == 0:
                return "1%"
            if value < total and rounded == 100:
                return "99%"

            return f"{rounded}%"

        requests_providers = []
        matches_providers = []
        discrepancies_providers = []

        for row in raw_metrics:
            name = row.provider_name
            p_requests = row.total_requests or 0
            p_checked = row.total_checked or 0
            p_disc = row.total_discrepancies or 0
            p_match = p_checked - p_disc

            requests_providers.append(ProviderStat(name=name, value=str(p_requests)))
            matches_providers.append(
                ProviderStat(
                    name=name, value=f"{p_match}/{format_pct(p_match, p_checked)}"
                )
            )
            discrepancies_providers.append(
                ProviderStat(
                    name=name, value=f"{p_disc}/{format_pct(p_disc, p_checked)}"
                )
            )

        return ReconciliationSummaryResponse(
            total_requests=SummaryBlock(
                total_value=str(global_total_requests), providers=requests_providers
            ),
            matches=SummaryBlock(
                total_value=f"{global_total_matches}/{format_pct(global_total_matches, global_total_checked)}",
                providers=matches_providers,
            ),
            discrepancies=SummaryBlock(
                total_value=f"{global_total_discrepancies}/{format_pct(global_total_discrepancies, global_total_checked)}",
                providers=discrepancies_providers,
            ),
        )
