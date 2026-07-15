from abc import ABC, abstractmethod
from datetime import datetime

from backend.models.rosters import Reconciliation


class BaseDocumentProvider(ABC):
    """Interface to get documents from any provider"""

    @abstractmethod
    async def fetch_documents_for_period(
        self, start: datetime, end: datetime
    ) -> list[dict]:
        pass


class BaseReportProvider(ABC):
    """Interface to get reports from any provider."""

    @abstractmethod
    async def fetch_reports_for_period(
        self, start: datetime, end: datetime, char_code: str
    ) -> list[dict]:
        pass


class ReconciliationStrategy(ABC):
    @abstractmethod
    async def execute(
        self,
        service,
        doc_source_id: int,
        discrepancy_type_id: int,
        user_id: int,
        period_start: datetime | None,
        period_end: datetime | None,
        file_bytes: bytes | None = None,
    ) -> Reconciliation:
        pass
