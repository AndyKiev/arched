from typing import Union, List

from sqlalchemy.exc import IntegrityError

from backend.schemas.rosters import (
    GlnCreate,
    SiteCreate,
    SiteGlnLinkCreate,
    SupplierUpdate,
)
from backend.services.base_service import BaseService
from fastapi import HTTPException, status
from backend.repositories.rosters import (
    GlnRepository,
    LegalEntityRepository,
    SupplierRepository,
    SiteRepository,
    DocTypeRepository,
)


class LegalEntityService(BaseService):
    def __init__(self, repository: LegalEntityRepository):
        super().__init__(repository)

    async def update_is_auchan(self, ids: Union[int, List[int]], value: bool) -> dict:
        """Оновлює поле is_auchan у LegalEntity за id або списком id."""
        if isinstance(ids, int):
            ids = [ids]
        if not ids:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Не передано жодного id для оновлення.",
            )

        updated_count = await self.repository.update_is_auchan(ids, value)
        if updated_count == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Жоден запис LegalEntity не знайдено для оновлення.",
            )

        return {
            "updated": updated_count,
            "is_auchan": value,
        }

    async def delete(self, legal_entity_id):
        return await self.repository.delete_by_id(legal_entity_id)

    async def get_by_reg_number(self, reg_number: str):
        return await self.repository.get_by_edrpou(reg_number)


class SupplierService(BaseService):
    def __init__(self, repository: SupplierRepository):
        super().__init__(repository)

    async def get_one(self, supplier_id: int):
        supplier = await self.repository.get_supplier_with_reg_number(supplier_id)

        if not supplier:
            raise HTTPException(status_code=404, detail="Постачальника не знайдено")

        return supplier

    async def delete(self, supplier_id: int) -> bool:
        success = await self.repository.delete(supplier_id)

        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Постачальника не знайдено",
            )

        return True

    async def update_supplier(self, item_id: int, schema: SupplierUpdate):
        item = await self.repository.get_by_id(item_id)
        if not item:
            raise HTTPException(status_code=404, detail="Постачальника не знайдено")

        return await self.update(model=item, model_update=schema)


class DocSourceService(BaseService):
    pass


class DocTypeService(BaseService):
    def __init__(self, repository: DocTypeRepository):
        super().__init__(repository)

    async def get_all_by_access(self, filters: dict):
        doc_types = await self.repository.get_all_by_access(filters)

        return doc_types


class DocTypesBySourceService(BaseService):
    pass


class SiteService(BaseService):
    def __init__(self, repository: SiteRepository):
        super().__init__(repository)

    async def get_sites_for_filter(self, is_active: bool = True):
        raw_sites = await self.repository.get_sites_for_filter(is_active)

        return [
            {"id": s.id, "name": s.name, "code": s.code, "short_name": s.short_name}
            for s in raw_sites
        ]

    async def create_new_site(self, data: SiteCreate):
        try:
            site = await self.repository.create_site(data.model_dump())
            await self.repository.session.commit()
            return site
        except IntegrityError:
            await self.repository.session.rollback()
            raise HTTPException(
                status_code=400,
                detail=f"Магазин з кодом {data.code} або назвою {data.name} вже існує.",
            )

    async def link_to_gln(self, data: SiteGlnLinkCreate):
        try:
            link = await self.repository.link_site_to_gln(
                site_id=data.site_id,
                gln_id=data.gln_id,
                auchan_legal_entity_id=data.auchan_legal_entity_id,
                doc_source_id=data.doc_source_id,
            )
            await self.repository.session.commit()
            return link
        except IntegrityError:
            await self.repository.session.rollback()
            raise HTTPException(
                status_code=400,
                detail="Такий зв'язок вже налаштований. Перевірте список неактивних записів.",
            )

    async def toggle_link_active_status(self, link_id: int):
        result = await self.repository.toggle_link_status(link_id)
        if not result:
            raise HTTPException(status_code=404, detail="Зв'язок не знайдено")

        await self.repository.session.commit()
        return {"id": result.id, "is_active": result.is_active}

    async def get_links_list(self, is_active: bool):
        links = await self.repository.get_all_links(is_active)
        return [
            {
                "id": row.id,
                "site_id": row.site_id,
                "site_name": row.site_name,
                "auchan_legal_entity_id": row.legal_entity_id,
                "auchan_legal_entity_name": row.legal_entity_name,
                "doc_source_id": row.source_id,
                "doc_source_name": row.source_name,
                "gln_id": row.gln_id,
                "gln_value": row.gln_value,
                "is_active": bool(row.is_active),
            }
            for row in links
        ]


class GlnService(BaseService):
    def __init__(self, repository: GlnRepository):
        super().__init__(repository)

    async def create_new_gln(self, data: GlnCreate):
        try:
            gln = await self.repository.create_gln(data.gln)
            await self.repository.session.commit()
            return gln
        except IntegrityError:
            await self.repository.session.rollback()
            raise HTTPException(
                status_code=400, detail=f"GLN {data.gln} вже зареєстрований в системі."
            )

    async def toggle_gln_active_status(self, gln_id: int):
        result = await self.repository.toggle_gln_status(gln_id)
        if not result:
            raise HTTPException(status_code=404, detail="GLN не знайдено")

        await self.repository.session.commit()
        return {"id": result.id, "is_active": result.is_active}

    async def get_sorted_gln_list(self):
        glns = await self.repository.get_all_glns()
        return [{"id": g.id, "gln": g.gln, "is_active": g.is_active} for g in glns]

    async def get_gln_by_value(self, gln_value):
        result = await self.repository.get_gln_by_value(gln_value)
        if not result:
            raise HTTPException(status_code=404, detail="GLN не знайдено")

        return result

    async def delete(self, gln_id):
        return await self.repository.delete_by_id(gln_id)
