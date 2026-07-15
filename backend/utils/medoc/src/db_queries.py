from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import (
    DocSource,
    DocTypesBySource,
    LegalEntity,
    ReportCode,
)
from backend.models.documents import Doc
from backend.models.reports import Report, ReportComment


async def get_legal_entity(session: AsyncSession, edrpou: str) -> int | None:
    result = await session.scalar(
        select(LegalEntity).where(LegalEntity.reg_number == edrpou)
    )
    return result


async def get_legal_entity2(session: AsyncSession, edrpou: str):
    result = await session.execute(
        select(LegalEntity).where(LegalEntity.reg_number == edrpou)
    )
    return result.scalar_one_or_none()


async def get_doc_source(
    session: AsyncSession, source_name: str = "M.E.doc"
) -> int | None:
    result = await session.scalar(
        select(DocSource.id).where(DocSource.name == source_name)
    )
    return result


async def get_doc_type_by_source(
    session: AsyncSession,
    source_id: int,
    external_name: str,
) -> int | None:

    result = await session.scalar(
        select(DocTypesBySource.doc_type_id).where(
            DocTypesBySource.doc_source_id == source_id,
            DocTypesBySource.external_name == external_name,
            DocTypesBySource.activated == 1,
        )
    )

    return result


async def get_ready_documents(session: AsyncSession, source_id: int):
    return await session.scalars(
        select(Doc).where(Doc.doc_source_id == source_id, Doc.status == "ready")
    )


async def get_report_codes(session: AsyncSession):
    result = await session.execute(select(ReportCode))
    return {t[0].code.upper(): t[0].id for t in result}


async def get_ready_month_reports(
    session: AsyncSession, year: int = None, month: int = None
):
    query = select(Report).where(Report.status == "ready")

    # TODO testing
    # query = select(Report).where(Report.status == "ready", Report.report_code_id == 44)

    if year and month:
        target_date = date(year, month, 1)
        query = query.where(Report.date == target_date)

    result = await session.scalars(query)
    return result.all()


async def get_reports(session: AsyncSession, source_id: int):
    return await session.scalars(
        select(Report).where(Report.doc_source_id == source_id)
    )


async def create_report_comment(session, data: dict):
    stmt = select(ReportComment).where(
        ReportComment.report_id == data["id"],
        ReportComment.text == data["comment"],
        ReportComment.origin == "api",
    )
    result = await session.execute(stmt)

    exists = result.scalars().first()

    if exists:
        return

    new_comment = ReportComment(
        report_id=data["id"],
        author_name=data["user"],
        origin="api",
        text=data["comment"],
    )
    session.add(new_comment)
    await session.flush()


async def get_all_auchan_legal_entities_edrpou(session: AsyncSession):
    result = await session.execute(
        select(LegalEntity.reg_number).where(LegalEntity.is_auchan == True)
    )
    return result.scalars().all()
