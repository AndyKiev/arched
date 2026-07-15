from datetime import datetime
from typing import Any, Sequence

from sqlalchemy import Row, RowMapping, func, select, exists, and_, or_
from sqlalchemy.orm import aliased
from backend.models.rosters import DocSiteLink, DocSourcesSitesLink, Site, Supplier
from backend.models import (
    Doc,
    DocAddition,
    DocGroup,
    AccessGroup,
    UserAccessGroup,
    DocAccessGroup,
)
from backend.models.documents import (
    DocComment,
    DocDirection,
    DocSource,
    DocType,
    DocGroupDocTypeLink,
)
from backend.models.rosters import LegalEntity, doc_legal_entities
from backend.repositories.base_repository import (
    BaseCommentsRepository,
    BaseRepository,
    BaseSortBuilder,
)


class DocRepository(BaseRepository):
    model = Doc

    async def get_all(
        self,
        filters: dict = None,
        filter_in: dict = None,
        skip: int = None,
        limit: int = None,
        sort_by: str = None,
        sort_order: str = "asc",
    ) -> Sequence[Row[Any] | RowMapping | Any]:

        stmt = (
            select(Doc)
            .join(Doc.doc_type)
            .join(DocType.link)
            .join(DocGroupDocTypeLink.doc_group)
            .join(DocGroup.doc_access_group)
            .join(DocAccessGroup.access_group)
            .join(AccessGroup.user_access_groups)
            .where(UserAccessGroup.user_id == filters["user_id"])
            .distinct()
        )

        if filters.get("doc_group_id"):
            stmt = stmt.where(DocGroup.id == filters["doc_group_id"])

        if filters and "auchan_legal_entity_id" in filters:

            auchan_id = filters["auchan_legal_entity_id"][0]

            le_ids = []

            if "supplier_id" in filters:
                supplier_le_ids_query = await self.session.execute(
                    select(Supplier.legal_entity_id).where(
                        Supplier.id.in_(filters["supplier_id"])
                    )
                )
                supplier_le_ids = supplier_le_ids_query.scalars().all()
                if supplier_le_ids:
                    le_ids.extend(supplier_le_ids)

            if "legal_entity_id" in filters:
                le_ids.extend(filters["legal_entity_id"])

            if le_ids:

                if filters.get("direction") == "out":

                    subq = (
                        select(1)
                        .select_from(DocDirection)
                        .where(
                            DocDirection.doc_id == Doc.id,
                            DocDirection.sender_id == auchan_id,
                            DocDirection.receiver_id.in_(le_ids),
                        )
                        .correlate(Doc)
                    )

                elif filters.get("direction") == "in":

                    # subq = select(1).where(
                    #     and_(
                    #         (DocDirection.doc_id == Doc.id),
                    #         (
                    #             DocDirection.sender_id.in_(le_ids),
                    #             DocDirection.receiver_id == auchan_id,
                    #         ),
                    #     )
                    # )
                    subq = select(1).where(
                        and_(
                            DocDirection.doc_id == Doc.id,
                            DocDirection.sender_id.in_(le_ids),
                            DocDirection.receiver_id == auchan_id,
                        )
                    )

                else:

                    subq = select(1).where(
                        (DocDirection.doc_id == Doc.id)
                        & or_(
                            and_(
                                DocDirection.sender_id == auchan_id,
                                DocDirection.receiver_id.in_(le_ids),
                            ),
                            and_(
                                DocDirection.sender_id.in_(le_ids),
                                DocDirection.receiver_id == auchan_id,
                            ),
                        )
                    )

            else:

                if filters.get("direction") == "out":

                    subq = (
                        select(1)
                        .select_from(DocDirection)
                        .where(
                            DocDirection.doc_id == Doc.id,
                            DocDirection.sender_id == auchan_id,
                        )
                        .correlate(Doc)
                    )

                elif filters.get("direction") == "in":

                    subq = (
                        select(1)
                        .select_from(DocDirection)
                        .where(
                            DocDirection.doc_id == Doc.id,
                            DocDirection.receiver_id == auchan_id,
                        )
                        .correlate(Doc)
                    )

                else:

                    subq = (
                        select(1)
                        .select_from(DocDirection)
                        .where(
                            DocDirection.doc_id == Doc.id,
                            or_(
                                DocDirection.sender_id == auchan_id,
                                DocDirection.receiver_id == auchan_id,
                            ),
                        )
                        .correlate(Doc)
                    )

            stmt = stmt.where(exists(subq))

        if filters and "site_id" in filters:
            site_ids = filters["site_id"]
            gln_subquery = (
                select(DocSourcesSitesLink.gln_id)
                .where(DocSourcesSitesLink.site_id.in_(site_ids))
                .scalar_subquery()
            )

            # Використовуємо exists для фільтрації, щоб не плодити дублікати через джоіни
            stmt = stmt.where(
                exists().where(
                    (DocSiteLink.doc == Doc.id)
                    & or_(
                        DocSiteLink.site_sender_gln_id.in_(gln_subquery),
                        DocSiteLink.site_recepient_gln_id.in_(gln_subquery),
                    )
                )
            )

        if filters and "amount" in filters:
            stmt = stmt.join(DocAddition).where(DocAddition.amount == filters["amount"])
        elif filters and "amount_from" in filters:
            stmt = stmt.join(DocAddition).where(
                DocAddition.amount >= filters["amount_from"],
                DocAddition.amount <= filters["amount_to"],
            )

        if filters and "status" in filters:
            stmt = stmt.where(self.model.status.in_(filters["status"]))
        else:
            stmt = stmt.where(self.model.status == "success")

        if filters:
            if "id" in filters:
                stmt = stmt.filter(self.model.id.in_(filters["id"]))
            if "number" in filters:
                stmt = stmt.filter(self.model.number.in_(filters["number"]))
            if "doc_number" in filters:
                stmt = stmt.filter(self.model.doc_number.in_(filters["doc_number"]))
            if "direction" in filters:
                stmt = stmt.filter(self.model.direction == filters["direction"])
            if "date_from" in filters:
                stmt = stmt.filter(self.model.date >= filters["date_from"])
            if "date_to" in filters:
                stmt = stmt.filter(self.model.date <= filters["date_to"])
            if "date_created_from" in filters:
                stmt = stmt.filter(
                    self.model.date_created >= filters["date_created_from"]
                )
            if "date_created_to" in filters:
                stmt = stmt.filter(self.model.date_created < filters["date_created_to"])
            if "doc_source_id" in filters:
                stmt = stmt.filter(
                    self.model.doc_source_id.in_(filters["doc_source_id"])
                )
            if "doc_type_id" in filters:
                stmt = stmt.filter(self.model.doc_type_id.in_(filters["doc_type_id"]))
            if "name" in filters:
                name = filters["name"]
                stmt = stmt.where(self.model.name.ilike(f"%{name}%"))

        stmt = DocSortBuilder.apply(stmt, sort_by, sort_order)

        # try:
        #     compiled = stmt.compile(
        #         compile_kwargs={"literal_binds": True},
        #         dialect=self.session.bind.dialect,
        #     )
        #     print("\n" + "=" * 80)
        #     print(compiled)
        #     print("=" * 80 + "\n")
        # except Exception as e:
        #     print(f"Не вдалося скомпілювати запит для прінта: {e}")

        total = None
        if skip is not None and limit is not None:
            total = await self._get_count(stmt)
            stmt = stmt.offset(skip).limit(limit)

        result = await self.session.scalars(stmt)
        items_raw = result.unique().all()

        items = []
        auchan_id = (
            filters["auchan_legal_entity_id"][0]
            if filters and "auchan_legal_entity_id" in filters
            else None
        )

        if items_raw:

            docs_subquery = stmt.order_by(None).with_only_columns(Doc.id).subquery()

            SiteSender = aliased(Site)
            SiteReceiver = aliased(Site)
            LinkSender = aliased(DocSourcesSitesLink)
            LinkReceiver = aliased(DocSourcesSitesLink)

            site_query = (
                select(
                    DocSiteLink.doc,
                    SiteSender.short_name.label("s_acr"),
                    SiteReceiver.short_name.label("r_acr"),
                    SiteSender.code.label("s_code"),
                    SiteReceiver.code.label("r_code"),
                )
                .select_from(DocSiteLink)
                .join(
                    docs_subquery,
                    docs_subquery.c.id == DocSiteLink.doc,
                )
                .join(
                    LinkSender,
                    DocSiteLink.site_sender_gln_id == LinkSender.gln_id,
                    isouter=True,
                )
                .join(
                    SiteSender,
                    LinkSender.site_id == SiteSender.id,
                    isouter=True,
                )
                .join(
                    LinkReceiver,
                    DocSiteLink.site_recepient_gln_id == LinkReceiver.gln_id,
                    isouter=True,
                )
                .join(
                    SiteReceiver,
                    LinkReceiver.site_id == SiteReceiver.id,
                    isouter=True,
                )
            )

            site_result = await self.session.execute(site_query)
            site_map = {
                r.doc: (r.s_acr, r.r_acr, r.s_code, r.r_code) for r in site_result.all()
            }

            for item in items_raw:
                s_acr, r_acr, s_code, r_code = site_map.get(
                    item.id, (None, None, None, None)
                )
                parts = []
                if s_acr:
                    parts.append(f"[S] {s_code} /{s_acr}")
                if r_acr:
                    parts.append(f"[R] {r_code} /{r_acr}")
                item.site_info = " ".join(parts) if parts else None

                if auchan_id:
                    if item.direction != "internal":
                        if (
                            item.directions
                            and item.directions[0].receiver_id == auchan_id
                        ):
                            item.direction = "in"
                        elif (
                            item.directions
                            and item.directions[0].sender_id == auchan_id
                        ):
                            item.direction = "out"
                items.append(item)
        else:
            items = items_raw

        if total is not None:
            return items, total

        return items

    async def _get_count(self, stmt) -> int:
        count_stmt = select(func.count()).select_from(stmt.subquery())
        result = await self.session.execute(count_stmt)
        return result.scalar_one()

    async def create_manual_document(self, data: dict) -> Doc:
        try:
            new_doc = Doc(**{k: v for k, v in data.items() if hasattr(Doc, k)})
            self.session.add(new_doc)
            await self.session.flush()

            new_addition = DocAddition(
                doc_id=new_doc.id,
                is_archived=False,
                parent=None,
                **{k: v for k, v in data.items() if hasattr(DocAddition, k)},
            )
            if hasattr(DocAddition, "children"):
                new_addition.children = str(data.get("children", []))
            self.session.add(new_addition)

            a_id = data.get("auchan_legal_entity_id")
            c_raw = data.get("legal_entity_id")
            c_id = c_raw[0] if isinstance(c_raw, list) and c_raw else c_raw
            direction = data.get("direction")

            directions_to_create = []

            if direction == "internal":
                directions_to_create.append(
                    DocDirection(doc_id=new_doc.id, sender_id=a_id, receiver_id=c_id)
                )
            else:
                s_id, r_id = (c_id, a_id) if direction == "in" else (a_id, c_id)
                directions_to_create.append(
                    DocDirection(doc_id=new_doc.id, sender_id=s_id, receiver_id=r_id)
                )

            for dr in directions_to_create:
                self.session.add(dr)

            await self.session.flush()
            return new_doc

        except Exception as e:
            await self.session.rollback()
            raise e

    async def get_by_period(
        self, start: datetime, end: datetime, doc_source_id: int
    ) -> Sequence[Doc]:
        start_dt = start.replace(hour=0, minute=0, second=0, microsecond=0)
        end_dt = end.replace(hour=23, minute=59, second=59, microsecond=999999)

        stmt = select(self.model).where(
            self.model.date_created >= start_dt,
            self.model.date_created <= end_dt,
            self.model.doc_source_id == doc_source_id,
        )
        result = await self.session.scalars(stmt)
        return result.all()

    async def get_doc_type_by_id(self, doc_type_id: int):
        return await self.session.get(DocType, doc_type_id)

    async def get_legal_entities_by_ids(self, ids: list[int]):
        query = await self.session.execute(
            select(LegalEntity).where(LegalEntity.id.in_(ids))
        )
        return query.scalars().all()


class DocCommentsRepository(BaseCommentsRepository):
    model = DocComment

    async def get_comments(self, pk: int):
        return await self.get_comments_by_parent_id("doc_id", pk)


class DocSortBuilder(BaseSortBuilder):
    @classmethod
    def _legal_subquery(cls, col):
        return (
            select(col)
            .where(doc_legal_entities.c.doc_id == Doc.id)
            .where(LegalEntity.id == doc_legal_entities.c.legal_entity_id)
            .order_by(LegalEntity.is_auchan.asc())
            .limit(1)
            .correlate(Doc)
            .scalar_subquery()
        )

    _fields = {
        "doc_name": Doc.name,
        "doc_date": Doc.date,
        "doc_number": Doc.doc_number,
        "date_created": Doc.date_created,
        "doc_type_name": DocType.name,
        "doc_source_name": DocSource.name,
        "doc_amount": DocAddition.amount,
        "legal_entity_reg_number": _legal_subquery.__func__(
            None, LegalEntity.reg_number
        ),
        "legal_entities_text": _legal_subquery.__func__(None, LegalEntity.name),
    }

    _joins = {
        "doc_type_name": Doc.doc_type,
        "doc_source_name": Doc.doc_sources,
        "doc_amount": Doc.doc_addition,
    }

    @classmethod
    def _get_secondary_sort(cls):
        return Doc.id.asc()

    @classmethod
    def apply(cls, stmt, sort_by: str, sort_order: str = "asc"):
        default = lambda s: s.order_by(Doc.date.desc(), Doc.id.asc())
        return super().apply(stmt, sort_by, sort_order, default_sort=default)


class DocGroupRepository(BaseRepository):
    model = DocGroup

    async def get_access_doc_groups(
        self, user_id: int
    ) -> Sequence[Row[Any] | RowMapping | Any]:

        stmt = (
            select(DocGroup)
            .join(DocGroup.doc_access_group)
            .join(DocAccessGroup.access_group)
            .join(AccessGroup.user_access_groups)
            .where(UserAccessGroup.user_id == user_id)
            .distinct()
        )

        doc_groups = await self.session.scalars(stmt)

        return doc_groups.all()


class DocGroupTypeLinkRepository(BaseRepository):
    model = DocGroupDocTypeLink
