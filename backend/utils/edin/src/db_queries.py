from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import (
    DocSource,
    DocTypesBySource,
    LegalEntity,
)
from backend.models.documents import Doc
from backend.models.rosters import Gln, Site, DocSiteLink, DocSourcesSitesLink


async def get_legal_entity(session: AsyncSession, edrpou: str) -> int | None:
    result = await session.scalar(
        select(LegalEntity).where(LegalEntity.reg_number == edrpou)
    )
    return result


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


async def get_ready_documents(
    session: AsyncSession,
    source_id: int,
) -> int | None:

    return await session.scalars(
        select(Doc).where(Doc.doc_source_id == source_id, Doc.status == "ready")
    )


async def get_types_by_source(session, source_id, direction):
    query = await session.execute(
        select(DocTypesBySource).where(
            DocTypesBySource.doc_source_id == source_id,
            DocTypesBySource.activated == 1,
            DocTypesBySource.direction == direction,
        )
    )
    return query.scalars().all()


async def get_gln_with_site(session: AsyncSession, gln_str: str) -> Gln | None:
    stmt = select(Gln).where(Gln.gln == gln_str)
    result = await session.execute(stmt)
    return result.scalar_one_or_none()


async def find_our_gln_in_pair(
    session: AsyncSession, sender_gln: str, receiver_gln: str
) -> Gln | None:
    stmt = select(Gln).where(Gln.gln.in_([sender_gln, receiver_gln]))
    result = await session.execute(stmt)
    return result.scalar_one_or_none()


async def get_site_by_gln(session: AsyncSession, gln_id: int) -> Site | None:
    stmt = (
        select(Site)
        .join(DocSourcesSitesLink, Site.id == DocSourcesSitesLink.site_id)
        .where(DocSourcesSitesLink.gln_id == gln_id)
    )
    result = await session.execute(stmt)
    return result.scalar_one_or_none()


async def get_all_active_glns(session: AsyncSession) -> list[str]:
    stmt = select(Gln.gln).where(Gln.is_active == True)
    result = await session.execute(stmt)
    return result.scalars().all()


async def get_gln_id_by_value(session: AsyncSession, gln_str: str) -> int | None:
    stmt = select(Gln.id).where(Gln.gln == gln_str)
    result = await session.execute(stmt)
    return result.scalar_one_or_none()


async def create_doc_site_link(
    session: AsyncSession, doc_id: int, sender_gln_id: int, receiver_gln_id: int
):
    new_link = DocSiteLink(
        doc=doc_id,
        site_sender_gln_id=sender_gln_id,
        site_recepient_gln_id=receiver_gln_id,
    )
    session.add(new_link)


async def get_doc_source(
    session: AsyncSession, source_name: str = "EDI_N"
) -> int | None:
    result = await session.scalar(
        select(DocSource.id).where(DocSource.name == source_name)
    )
    return result


async def create_doc_site_link_if_not_exists(self, doc_id, s_gln_id, r_gln_id):
    # Перевіряємо, чи вже існує такий самий зв'язок
    stmt = select(DocSiteLink).where(
        DocSiteLink.doc == doc_id,
        DocSiteLink.site_sender_gln_id == s_gln_id,
        DocSiteLink.site_recepient_gln_id == r_gln_id,
    )
    result = await self.session.execute(stmt)
    existing_link = result.scalar_one_or_none()

    if not existing_link:
        new_link = DocSiteLink(
            doc=doc_id, site_sender_gln_id=s_gln_id, site_recepient_gln_id=r_gln_id
        )
        self.session.add(new_link)
        # flush, щоб дані підготувалися до коміту, але не закривали транзакцію
        await self.session.flush()
