import asyncio
from typing import Annotated, Any, Sequence, TypeVar

from sqlalchemy import Row, RowMapping, and_, asc, delete, desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Base

ModelType = TypeVar("ModelType", bound=Base)


class BaseRepository:
    model = None

    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, instance: ModelType) -> ModelType:
        self.session.add(instance)
        await self.session.commit()
        await self.session.refresh(instance)
        return instance

    async def mass_create(
        self,
        instances: list[ModelType],
    ) -> list[ModelType]:
        self.session.add_all(instances)
        await self.session.commit()
        return instances

    async def update(
        self,
        instance: ModelType,
        instance_update: dict,
    ) -> ModelType:
        for name, value in instance_update.items():
            setattr(instance, name, value)
        await self.session.commit()
        await self.session.refresh(instance)
        return instance

    async def mass_update(
        self,
        instances: list[ModelType],
        instance_update: dict,
    ) -> list[ModelType]:
        [
            setattr(instance, name, value)
            for name, value in instance_update.items()
            for instance in instances
        ]
        await self.session.commit()
        await asyncio.gather(
            *(self.session.refresh(instance) for instance in instances)
        )
        return instances

    async def delete(self, instance: ModelType) -> None:
        await self.session.delete(instance)
        await self.session.commit()

    async def get_by_id(self, id: int) -> Annotated[ModelType, None]:
        stmt = select(self.model).filter_by(id=id)
        result = await self.session.scalar(stmt)
        return result

    async def get_by_ids(self, ids: list[int]) -> list[ModelType]:
        stmt = select(self.model).where(self.model.id.in_(ids))
        result = await self.session.scalars(stmt)
        return result.all()

    async def delete_by_catalog_meti_id(self, catalog_meti_id: int) -> None:
        del_obj = delete(self.model).where(
            self.model.catalog_meti_id == catalog_meti_id
        )
        await self.session.execute(del_obj)
        await self.session.commit()

    async def delete_by_id(self, id_: int) -> None:
        del_obj = delete(self.model).where(self.model.id == id_)
        await self.session.execute(del_obj)
        await self.session.commit()

    async def get_all(
        self, filters: dict | None = None, sort: str = "id"
    ) -> Sequence[Row[Any] | RowMapping | Any]:
        stmt = select(self.model).order_by(sort)
        if filters:
            conditions = []
            if all([isinstance(value, list) for value in filters.values()]):
                conditions.extend(
                    getattr(self.model, key).in_(values)
                    for key, values in filters.items()
                )
            else:
                conditions.extend(
                    getattr(self.model, key) == value for key, value in filters.items()
                )
            stmt = stmt.filter(and_(*conditions))
        result = await self.session.scalars(stmt)
        return result.all()

    async def get_sort_all(
        self, filters: dict | None = None
    ) -> Sequence[Row[Any] | RowMapping | Any]:
        pass

    async def create_or_update(
        self, create_instances: list, update_instances: list
    ) -> None:
        pass

    async def get_all_excel(
        self, create_instances: list, update_instances: list
    ) -> None:
        pass

    async def commit(self):
        await self.session.commit()

    async def rollback(self):
        await self.session.rollback()

    async def flush(self):
        await self.session.flush()


class BaseCommentsRepository(BaseRepository):
    model = None

    async def get_comments_by_parent_id(
        self, column_name: str, pk: int
    ) -> list[ModelType]:
        column = getattr(self.model, column_name)

        stmt = select(self.model).where(column == pk).order_by(self.model.created.asc())
        result = await self.session.scalars(stmt)
        return list(result.all())


class BaseSortBuilder:
    _fields = {}
    _joins = {}

    @classmethod
    def apply(cls, stmt, sort_by: str, sort_order: str = "asc", default_sort=None):
        if not sort_by or sort_by not in cls._fields:
            return default_sort(stmt) if default_sort else stmt

        sort_func = desc if sort_order == "desc" else asc
        column = cls._fields[sort_by]

        if sort_by in cls._joins:
            model_to_join = cls._joins[sort_by]
            joined_entities = [
                mapper.class_
                for mapper in stmt.get_final_froms()
                if hasattr(mapper, "class_")
            ]
            if model_to_join not in joined_entities:
                stmt = stmt.outerjoin(cls._joins[sort_by])

        return stmt.order_by(sort_func(column), cls._get_secondary_sort())

    @classmethod
    def _get_secondary_sort(cls):
        return None
