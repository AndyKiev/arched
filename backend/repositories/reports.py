from datetime import datetime
from dateutil.rrule import rrule, MONTHLY
from typing import Any, Sequence

from sqlalchemy import Row, RowMapping, select, func

from backend.models import (
    ReportName,
    ReportCode,
    ReportGroup,
    Report,
    AccessGroup,
    User,
    ReportAccessGroup,
    UserAccessGroup,
)
from backend.models.reports import ReportComment
from backend.models.rosters import LegalEntity
from backend.repositories.base_repository import (
    BaseCommentsRepository,
    BaseRepository,
    BaseSortBuilder,
)


class ReportNameRepository(BaseRepository):
    model = ReportName


class ReportCodeRepository(BaseRepository):
    model = ReportCode

    async def get_all(
        self,
        filters: dict = None,
        filter_in: dict = None,
        skip: int = None,
        limit: int = None,
    ) -> Sequence[Row[Any] | RowMapping | Any]:

        stmt = select(self.model)

        if filters:

            if "report_name_ids" in filters:
                stmt = stmt.filter(
                    self.model.report_name_id.in_(filters["report_name_ids"])
                )

        result = await self.session.scalars(stmt)
        items = result.all()

        return items


class ReportGroupRepository(BaseRepository):
    model = ReportGroup

    async def get_access_report_group_all(
        self, user_id: int
    ) -> Sequence[Row[Any] | RowMapping | Any]:

        stmt = (
            select(ReportGroup)
            .join(ReportGroup.access_groups)
            .join(AccessGroup.users)
            .where(User.id == user_id)
            .distinct()
        )

        report_groups = await self.session.scalars(stmt)

        return report_groups.all()


class ReportRepository(BaseRepository):
    model = Report

    async def _get_count(self, stmt) -> int:
        count_stmt = select(func.count()).select_from(stmt.subquery())
        result = await self.session.execute(count_stmt)
        return result.scalar_one()

    async def get_by_period(
        self, start: datetime, end: datetime, doc_source_id: int
    ) -> Sequence[Report]:
        start_dt = start.replace(hour=0, minute=0, second=0, microsecond=0)
        end_dt = end.replace(hour=23, minute=59, second=59, microsecond=999999)
        stmt = select(self.model).where(
            self.model.date_create >= start_dt,
            self.model.date_create <= end_dt,
            self.model.doc_source_id == doc_source_id,
        )
        result = await self.session.scalars(stmt)
        return result.all()

    async def get_all(
        self,
        filters: dict = None,
        filter_in: dict = None,
    ) -> Sequence[Row[Any] | RowMapping | Any]:

        stmt = (
            select(self.model)
            .join(self.model.report_code)
            .join(ReportCode.report_name)
            .join(ReportName.report_group)
            .join(ReportGroup.report_access_groups)
            .join(ReportAccessGroup.access_group)
            .join(AccessGroup.user_access_groups)
            .where(UserAccessGroup.user_id == filters["user_id"])
            .distinct()
        )

        if "id" in filters:
            stmt = stmt.filter(self.model.id == filters["id"])

        if "ids" in filters:
            stmt = stmt.filter(self.model.id.in_(filters["ids"]))

        if "status" in filters:
            stmt = stmt.filter(self.model.status == filters["status"])

        if "report_name_id" in filters:
            stmt = stmt.filter(ReportCode.report_name_id.in_(filters["report_name_id"]))

        if "doc_source_id" in filters:
            stmt = stmt.filter(self.model.doc_source_id == filters["doc_source_id"])

        if "company_id" in filters:
            stmt = stmt.filter(self.model.company_id == filters["company_id"])

        if "report_code_id" in filters:
            stmt = stmt.filter(self.model.report_code_id.in_(filters["report_code_id"]))

        if "report_group_id" in filters:
            stmt = stmt.filter(ReportGroup.id == filters["report_group_id"])

        if "period_type" in filters:
            stmt = stmt.filter(self.model.period.in_(filters["period_type"]))

        if "period_date" in filters:
            result = []
            for p in filters["period_date"]:
                start = datetime.strptime(p["start"], "%d.%m.%Y")
                end = datetime.strptime(p["end"], "%d.%m.%Y")

                for dt in rrule(MONTHLY, dtstart=start.replace(day=1), until=end):
                    result.append(dt.date())
            stmt = stmt.filter(self.model.date.in_(result))

        sorting = filters.get("sorting")
        sort_by = None
        sort_order = "asc"

        if sorting:
            if hasattr(sorting, "sort_by"):
                sort_by = sorting.sort_by
                sort_order = sorting.sort_order

            else:
                sort_by = sorting.get("sort_by")
                sort_order = sorting.get("sort_order", "asc")

        if hasattr(sort_by, "value"):
            sort_by = sort_by.value
        if hasattr(sort_order, "value"):
            sort_order = sort_order.value

        if sort_by:
            stmt = ReportSortBuilder.apply(stmt, sort_by, sort_order)

        total, total_pages = None, None
        if filters.get("size"):
            total = await self._get_count(stmt)
            total_pages = (
                (total + filters["size"] - 1) // filters["size"]
                if filters["size"] > 0
                else 0
            )

            stmt = stmt.limit(filters["size"]).offset(filters["offset"])

        result = await self.session.scalars(stmt)
        items = result.all()

        return {"items": items, "total": total, "total_pages": total_pages}


class ReportCommentsRepository(BaseCommentsRepository):
    model = ReportComment

    async def get_comments(self, pk: int):
        return await self.get_comments_by_parent_id("report_id", pk)


class ReportSortBuilder(BaseSortBuilder):
    _fields = {
        "report_name": Report.name,
        "report_code": ReportCode.code,
        "legal_entity_reg_number": LegalEntity.reg_number,
        "date_created": Report.date_create,
        "period_type": Report.period,
        "report_date": Report.date,
        "report_year": Report.date,
    }

    @classmethod
    def apply(cls, stmt, sort_by: Any = None, sort_order: str = "asc"):
        # ЛОГ 1: Що прийшло на вхід
        print(
            f"\n[SORT_DEBUG] Received: sort_by={sort_by} (type: {type(sort_by)}), order={sort_order}"
        )

        if not sort_by:
            return stmt.order_by(Report.date.desc(), Report.id.asc())

        if hasattr(sort_by, "value"):
            sort_by = sort_by.value
        if hasattr(sort_order, "value"):
            sort_order = sort_order.value

        # ЛОГ 2: Чи є таке поле в мапінгу
        if sort_by not in cls._fields:
            print(
                f"[SORT_DEBUG] Field '{sort_by}' NOT FOUND in _fields! Available: {list(cls._fields.keys())}"
            )
        else:
            print(f"[SORT_DEBUG] Mapping found: {cls._fields[sort_by]}")

        joined_models = [
            m.class_ for m in stmt.get_final_froms() if hasattr(m, "class_")
        ]

        if sort_by in ["report_name", "report_code"]:
            if ReportCode not in joined_models:
                stmt = stmt.outerjoin(
                    ReportCode, Report.report_code_id == ReportCode.id
                )
            if ReportName not in joined_models and sort_by == "report_name":
                stmt = stmt.outerjoin(
                    ReportName, ReportCode.report_name_id == ReportName.id
                )

        if sort_by == "legal_entity_reg_number" and LegalEntity not in joined_models:
            stmt = stmt.outerjoin(LegalEntity, Report.company_id == LegalEntity.id)

        final_stmt = super().apply(stmt, sort_by, sort_order)
        return final_stmt
