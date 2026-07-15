from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from backend.models import AuchanToken, DocSource, DocTypesBySource


async def get_active_companies(session: AsyncSession) -> dict[int, str]:
    query = select(AuchanToken).where(AuchanToken.activate == True)
    result = await session.execute(query)
    return {item[0].legal_entity_id: item[0].token for item in result.all()}


async def get_doc_source_id(
    session: AsyncSession, source_name: str = "Вчасно"
) -> int | None:
    query = select(DocSource.id).where(DocSource.name == source_name)
    result = await session.execute(query)
    return result.scalar_one_or_none()


async def get_active_types_by_source(session: AsyncSession, source_id: int) -> dict:
    query = select(DocTypesBySource).where(
        DocTypesBySource.doc_source_id == source_id,
        DocTypesBySource.activated == 1,
    )
    result = await session.execute(query)
    return {
        q[0].external_code: {
            "external_name": q[0].external_name,
            "external_status": q[0].external_status,
            "direction": q[0].direction,
            "activated": q[0].activated,
            "doc_source_id": q[0].doc_source_id,
            "doc_type_id": q[0].doc_type_id,
        }
        for q in result.all()
        if q[0].external_code
    }
