from typing import Any, Sequence

from pydantic import BaseModel
from sqlalchemy import Row, RowMapping

from backend.models.users import User
from backend.repositories import BaseRepository
from backend.repositories.base_repository import ModelType


class BaseService:
    def __init__(self, repository: BaseRepository) -> None:
        self.repository: BaseRepository = repository

    async def create(
        self,
        model: BaseModel,
    ) -> ModelType:
        model = self.repository.model(**model.model_dump())
        return await self.repository.create(instance=model)

    async def update(
        self,
        model: ModelType,
        model_update: BaseModel,
        partial: bool = True,
    ) -> ModelType:
        return await self.repository.update(
            instance=model,
            instance_update=model_update.model_dump(exclude_unset=partial),
        )

    async def delete(
        self,
        model: ModelType,
    ) -> None:
        await self.repository.delete(instance=model)

    async def get_all(
        self, params: dict | None = None, sort: str | None = None
    ) -> Sequence[Row[Any] | RowMapping | Any]:
        return await self.repository.get_all(params, sort)

    async def get_single(self, id: int) -> ModelType:
        return await self.repository.get_by_id(id=id)


class BaseCommentService(BaseService):
    def __init__(self, repository: BaseRepository) -> None:
        self.repository: BaseRepository = repository

    async def create_comment(self, schema: BaseModel, current_user: User) -> ModelType:
        data = schema.model_dump()
        data["author_name"] = current_user.full_name
        data["author_id"] = current_user.id
        data["origin"] = "manual"
        db_obj = self.repository.model(**data)
        return await self.repository.create(instance=db_obj)

    async def get_by_id(self, pk: int) -> list[ModelType]:
        return await self.repository.get_comments(pk)

    async def update_comment(
        self, comment_id: int, schema: BaseModel, current_user: User
    ) -> ModelType:
        comment = await self.repository.get_by_id(comment_id)
        if not comment:
            return None

        is_admin = "admin" in getattr(current_user, "groups", [])
        if comment.origin == "api" or (
            comment.author_id != current_user.id and not is_admin
        ):
            return "forbidden"

        return await self.repository.update(
            instance=comment, instance_update=schema.model_dump(exclude_unset=True)
        )

    async def delete_comment(self, comment_id: int, current_user: User) -> ModelType:
        comment = await self.repository.get_by_id(comment_id)
        if not comment:
            return None

        is_admin = "admin" in getattr(current_user, "groups", [])
        if comment.origin == "api" or (
            comment.author_id != current_user.id and not is_admin
        ):
            return "forbidden"

        self.repository.session.expunge(comment)
        await self.repository.delete(comment)
        return comment
