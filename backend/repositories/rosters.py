from typing import Iterable, List, Any, Optional, Sequence

from sqlalchemy import case, func, select, update, Row, RowMapping
from sqlalchemy.orm import joinedload, selectinload

from backend.models import (
    DocSource,
    LegalEntity,
    Supplier,
    DocType,
    DocTypesBySource,
    DocGroupDocTypeLink,
    DocGroup,
    DocAccessGroup,
    AccessGroup,
    UserAccessGroup,
)
from backend.models.users import UserLegalEntity
from backend.repositories.base_repository import BaseRepository
from backend.models.rosters import (
    DiscrepancyType,
    Site,
    DocSourcesSitesLink,
    Gln,
    Reconciliation,
    DiscrepancyDetail,
)


class LegalEntityRepository(BaseRepository):
    model = LegalEntity

    async def get_all(
        self,
        filters: dict = None,
        filter_in: dict = None,
    ) -> Sequence[Row[Any] | RowMapping | Any]:

        stmt = select(self.model)

        if filters and "user_id" in filters:
            user_id = filters["user_id"]
            stmt = stmt.join(
                UserLegalEntity, self.model.id == UserLegalEntity.legal_entity_id
            ).where(UserLegalEntity.user_id == user_id)

        if filters and "name" in filters:
            name = filters["name"]
            stmt = stmt.where(self.model.name.ilike(f"%{name}%"))

        if filters:
            if "reg_number" in filters:
                stmt = stmt.filter(self.model.reg_number.in_(filters["reg_number"]))
            if "is_auchan" in filters:
                stmt = stmt.filter(self.model.is_auchan == filters["is_auchan"])

        if filters and "id" in filters:
            stmt = stmt.where(self.model.id == filters["id"])

        stmt = stmt.order_by("reg_number")
        result = await self.session.scalars(stmt)
        return result.all()

    async def update_is_auchan(self, ids: list[int], value: bool) -> int:
        """Оновлює is_auchan для списку id. Повертає кількість оновлених."""
        if not ids:
            return 0

        stmt = (
            update(self.model)
            .where(self.model.id.in_(ids))
            .values(is_auchan=value)
            .execution_options(synchronize_session=False)
        )
        res = await self.session.execute(stmt)
        await self.session.commit()
        return res.rowcount or 0

    async def get_all_auchan_legal_entities_edrpou(self):
        result = await self.session.execute(
            select(LegalEntity.reg_number).where(LegalEntity.is_auchan == True)
        )
        return result.scalars().all()

    async def get_auchan_legal_entity(self, legal_entity_id: int) -> LegalEntity | None:
        stmt = select(LegalEntity).where(
            LegalEntity.id == legal_entity_id, LegalEntity.is_auchan == True
        )
        return await self.session.scalar(stmt)

    async def get_by_edrpou(self, reg_number):
        stmt = select(self.model).where(self.model.reg_number == reg_number)
        return await self.session.scalar(stmt)


class SupplierRepository(BaseRepository):
    model = Supplier

    async def get_all(
        self,
        filters: dict = None,
        filter_in: dict = None,
    ) -> Sequence[Row[Any] | RowMapping | Any]:

        stmt = select(self.model)

        if filters:
            if "name" in filters:
                name = filters["name"]
                stmt = stmt.where(self.model.name.ilike(f"%{name}%"))

            if "supplier_code" in filters:
                stmt = stmt.filter(
                    self.model.supplier_code.in_(filters["supplier_code"])
                )

        stmt = stmt.order_by("id")
        result = await self.session.scalars(stmt)
        return result.all()

    async def get_by_legal_entity_reg_numbers(
        self, reg_numbers: Iterable[int] | None = None
    ) -> List[Supplier]:
        """Повертає всі Suppliers, чиї LegalEntity мають reg_numbers зі списку."""
        stmt = (
            select(self.model)
            .join(LegalEntity)
            .options(selectinload(self.model.legal_entity))
        )

        # Обробка списку reg_numbers без пагінації
        regs = [r for r in reg_numbers if r is not None]
        stmt = stmt.where(LegalEntity.reg_number.in_(regs)).order_by(self.model.id)
        res = await self.session.execute(stmt)
        return list(res.scalars().all())

    async def get_supplier_with_reg_number(self, supplier_id: int):
        stmt = (
            select(Supplier, LegalEntity.reg_number.label("legal_entity_reg_number"))
            .join(LegalEntity)
            .where(Supplier.id == supplier_id)
        )

        result = await self.session.execute(stmt)
        row = result.first()

        if row:
            supplier = row.Supplier
            setattr(supplier, "legal_entity_reg_number", row.legal_entity_reg_number)
            return supplier
        return None

    async def delete(self, supplier_id: int) -> bool:
        stmt = select(Supplier).where(Supplier.id == supplier_id)
        result = await self.session.execute(stmt)
        item = result.scalar_one_or_none()

        if not item:
            return False

        await self.session.delete(item)
        await self.session.commit()
        return True


class DocSourceRepository(BaseRepository):
    model = DocSource


class DocTypeRepository(BaseRepository):
    model = DocType

    async def get_all_by_access(self, filters):

        stmt = (
            select(DocType)
            .join(DocType.link)
            .join(DocGroupDocTypeLink.doc_group)
            .join(DocGroup.doc_access_group)
            .join(DocAccessGroup.access_group)
            .join(AccessGroup.user_access_groups)
            .where(UserAccessGroup.user_id == filters["user_id"])
        )

        if filters.get("doc_source_id"):
            stmt = stmt.join(DocType.doc_types_by_source).where(
                DocTypesBySource.doc_source_id == filters["doc_source_id"],
                DocTypesBySource.activated == True,
            )

        if filters.get("doc_group_id"):
            stmt = stmt.where(DocGroup.id == filters.get("doc_group_id"))

        stmt = stmt.distinct().order_by(DocType.name.asc())

        result = await self.session.scalars(stmt)
        return result.all()


class DocTypesBySourceRepository(BaseRepository):
    model = DocTypesBySource


class SiteRepository(BaseRepository):
    model = Site

    async def get_sites_for_filter(
        self,
        is_active: bool = True,
    ):
        stmt = (
            select(Site)
            .order_by(Site.name.asc())
            .join(DocSourcesSitesLink, Site.id == DocSourcesSitesLink.site_id)
            .distinct()
        )

        if is_active is not None:
            stmt = stmt.where(DocSourcesSitesLink.is_active == is_active)

        result = await self.session.scalars(stmt)
        return result.all()

    async def create_site(self, data: dict) -> Site:
        new_site = Site(
            code=data["code"], name=data["name"], short_name=data["short_name"]
        )
        self.session.add(new_site)
        await self.session.flush()
        return new_site

    async def link_site_to_gln(
        self, site_id: int, gln_id: int, auchan_legal_entity_id: int, doc_source_id: int
    ):
        new_link = DocSourcesSitesLink(
            site_id=site_id,
            gln_id=gln_id,
            auchan_legal_entity_id=auchan_legal_entity_id,
            doc_source_id=doc_source_id,
            is_active=True,
        )
        self.session.add(new_link)
        await self.session.flush()
        return new_link

    async def toggle_link_status(self, link_id: int):
        stmt = (
            update(DocSourcesSitesLink)
            .where(DocSourcesSitesLink.id == link_id)
            .values(is_active=case((DocSourcesSitesLink.is_active == 1, 0), else_=1))
            .returning(DocSourcesSitesLink.id, DocSourcesSitesLink.is_active)
        )
        result = await self.session.execute(stmt)
        return result.fetchone()

    async def get_all_links(self, is_active: bool = None):
        stmt = (
            select(
                DocSourcesSitesLink.id,
                DocSourcesSitesLink.site_id,
                Site.name.label("site_name"),
                DocSourcesSitesLink.auchan_legal_entity_id.label("legal_entity_id"),
                LegalEntity.name.label("legal_entity_name"),
                DocSourcesSitesLink.doc_source_id.label("source_id"),
                DocSource.name.label("source_name"),
                DocSourcesSitesLink.gln_id,
                Gln.gln.label("gln_value"),
                DocSourcesSitesLink.is_active,
            )
            .join(Site, DocSourcesSitesLink.site_id == Site.id)
            .join(
                LegalEntity,
                DocSourcesSitesLink.auchan_legal_entity_id == LegalEntity.id,
            )
            .join(DocSource, DocSourcesSitesLink.doc_source_id == DocSource.id)
            .join(Gln, DocSourcesSitesLink.gln_id == Gln.id)
            .order_by(DocSourcesSitesLink.id.desc())
        )

        if is_active is not None:
            stmt = stmt.where(DocSourcesSitesLink.is_active == (1 if is_active else 0))

        result = await self.session.execute(stmt)
        return result.all()


class GlnRepository(BaseRepository):
    model = Gln

    async def get_all_glns(self):
        stmt = select(Gln).order_by(Gln.gln.asc())
        result = await self.session.scalars(stmt)
        return result.all()

    async def get_all_active_glns(self) -> list[str]:
        stmt = select(Gln.gln).where(Gln.is_active == True)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def create_gln(self, gln_value: str) -> Gln:
        new_gln = Gln(gln=gln_value, is_active=True)
        self.session.add(new_gln)
        await self.session.flush()
        return new_gln

    async def toggle_gln_status(self, gln_id: int):
        stmt = (
            update(Gln)
            .where(Gln.id == gln_id)
            .values(is_active=case((Gln.is_active == 1, 0), else_=1))
            .returning(Gln.id, Gln.is_active)
        )
        result = await self.session.execute(stmt)
        return result.fetchone()

    async def get_gln_by_value(self, gln_value: str):
        stmt = select(Gln).where(Gln.gln == gln_value)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()


class ReconciliationRepository(BaseRepository):
    model = Reconciliation

    async def get_by_id(self, reconciliation_id: int) -> Reconciliation | None:
        stmt = (
            select(self.model)
            .options(joinedload(self.model.user))
            .options(joinedload(self.model.doc_source))
            .options(joinedload(self.model.discrepancy_type))
            .where(self.model.id == reconciliation_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_all(self) -> list[Reconciliation]:
        stmt = (
            select(self.model)
            .options(joinedload(self.model.user))
            .options(joinedload(self.model.doc_source))
            .options(joinedload(self.model.discrepancy_type))
            .order_by(self.model.id.desc())
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_global_metrics_by_providers(self) -> list:
        stmt = (
            select(
                DocSource.name.label("provider_name"),
                func.count(self.model.id).label("total_requests"),
                func.sum(self.model.total_checked).label("total_checked"),
                func.sum(self.model.discrepancies_count).label("total_discrepancies"),
            )
            .join(DocSource, self.model.doc_source_id == DocSource.id)
            .group_by(DocSource.name)
        )
        result = await self.session.execute(stmt)
        return result.all()


class DiscrepancyDetailRepository(BaseRepository):
    model = DiscrepancyDetail

    async def get_all_by_reconciliation(
        self, reconciliation_id: int
    ) -> list[DiscrepancyDetail]:
        stmt = (
            select(self.model)
            .options(joinedload(self.model.doc_source))
            .where(self.model.reconciliation_id == reconciliation_id)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()


class DiscrepancyTypeRepository(BaseRepository):
    model = DiscrepancyType
