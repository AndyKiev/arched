from fastapi import HTTPException
from sqlalchemy import Row, Sequence, and_, select
from sqlalchemy.exc import IntegrityError

from backend.models import (
    User,
    AccessGroup,
    UserAccessGroup,
    ReportGroup,
    DocAccessGroup,
    ReportAccessGroup,
    DocGroup,
)
from backend.models.access import (
    AccessLevel,
    AccessLevelUiModule,
    AccessLevelUiPage,
    UiModule,
    UiOperation,
    UiPage,
)
from backend.models.rosters import LegalEntity
from backend.models.users import UserLegalEntity
from backend.repositories import BaseRepository


class UserRepository(BaseRepository):
    model = User

    async def add_group_to_user(self, data: dict) -> UserAccessGroup:

        user = await self.session.get(User, data["user_id"])

        if not user:
            raise HTTPException(
                status_code=404,
                detail="Користувача не знайдено",
            )

        access_group = await self.session.get(
            AccessGroup,
            data["access_group_id"],
        )

        if not access_group:
            raise HTTPException(
                status_code=404,
                detail="Групу доступу не знайдено",
            )

        user_group = UserAccessGroup(
            user_id=user.id,
            access_group_id=access_group.id,
        )

        self.session.add(user_group)

        try:
            await self.session.commit()
            return user_group

        except IntegrityError:
            await self.session.rollback()


class AccessGroupRepository(BaseRepository):
    model = AccessGroup


class UserAccessGroupRepository(BaseRepository):
    model = UserAccessGroup


class ReportAccessGroupRepository(BaseRepository):
    model = ReportAccessGroup

    async def add_access(self, data: dict) -> ReportAccessGroup:
        report_group_stmt = select(ReportGroup).where(
            ReportGroup.id == data["report_group_id"]
        )

        report_group = await self.session.scalar(report_group_stmt)

        if not report_group:
            raise HTTPException(
                status_code=404,
                detail="Групу звіту не знайдено",
            )

        access_group_stmt = select(AccessGroup).where(
            AccessGroup.id == data["access_group_id"]
        )

        access_group = await self.session.scalar(access_group_stmt)

        if not access_group:
            raise HTTPException(
                status_code=404,
                detail="Групу доступу не знайдено",
            )

        rag = ReportAccessGroup(
            report_group_id=report_group.id,
            access_group_id=access_group.id,
        )
        self.session.add(rag)

        try:
            await self.session.commit()
            return rag

        except IntegrityError:
            await self.session.rollback()


class DocAccessGroupRepository(BaseRepository):
    model = DocAccessGroup

    async def add_access(self, data: dict) -> DocAccessGroup:
        report_group_stmt = select(DocGroup).where(DocGroup.id == data["doc_group_id"])

        doc_group = await self.session.scalar(report_group_stmt)

        if not doc_group:
            raise HTTPException(
                status_code=404,
                detail="Групу документів не знайдено",
            )

        access_group_stmt = select(AccessGroup).where(
            AccessGroup.id == data["access_group_id"]
        )

        access_group = await self.session.scalar(access_group_stmt)

        if not access_group:
            raise HTTPException(
                status_code=404,
                detail="Групу доступу не знайдено",
            )

        dag = DocAccessGroup(
            doc_group_id=doc_group.id,
            access_group_id=access_group.id,
        )
        self.session.add(dag)

        try:
            await self.session.commit()
            return dag

        except IntegrityError:
            await self.session.rollback()


class UserLegalEntityRepository(BaseRepository):
    model = UserLegalEntity


class UiModuleRepository(BaseRepository):
    model = UiModule


class UiPageRepository(BaseRepository):
    model = UiPage


class AccessLevelUiModuleRepository(BaseRepository):
    model = AccessLevelUiModule


class UiOprerationRepository(BaseRepository):
    model = UiOperation


class AccessLevelUiPageRepository(BaseRepository):
    model = AccessLevelUiPage


class AccessLevelRepository(BaseRepository):
    model = AccessLevel


class UiPermissionRepository(BaseRepository):
    async def get_user_tabs(self, user_id: int) -> Sequence[str]:
        stmt = (
            select(UiModule.name)
            .join(AccessLevelUiModule, AccessLevelUiModule.module_id == UiModule.id)
            .join(AccessLevel, AccessLevel.id == AccessLevelUiModule.access_level_id)
            .join(AccessGroup, AccessGroup.access_level_id == AccessLevel.id)
            .join(UserAccessGroup, UserAccessGroup.access_group_id == AccessGroup.id)
            .where(UserAccessGroup.user_id == user_id)
            .distinct()
        )
        result = await self.session.scalars(stmt)
        return result.all()

    async def get_user_scopes(self, user_id: int) -> Sequence[Row]:
        stmt = (
            select(UiModule.name, UiPage.name, UiOperation.code)
            .join(UiPage, UiPage.module_id == UiModule.id)
            .join(AccessLevelUiPage, AccessLevelUiPage.page_id == UiPage.id)
            .join(UiOperation, UiOperation.id == AccessLevelUiPage.operation_id)
            .join(AccessLevel, AccessLevel.id == AccessLevelUiPage.access_level_id)
            .join(AccessGroup, AccessGroup.access_level_id == AccessLevel.id)
            .join(UserAccessGroup, UserAccessGroup.access_group_id == AccessGroup.id)
            .where(UserAccessGroup.user_id == user_id)
            .distinct()
        )
        result = await self.session.execute(stmt)
        return result.all()
