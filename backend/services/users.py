from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from backend.models.users import UserLegalEntity
from backend.repositories.rosters import LegalEntityRepository
from backend.repositories.users import (
    AccessLevelUiModuleRepository,
    AccessLevelUiPageRepository,
    UiModuleRepository,
    UiOprerationRepository,
    UiPageRepository,
    UserLegalEntityRepository,
    UserRepository,
    ReportAccessGroupRepository,
    DocAccessGroupRepository,
)
from backend.schemas.accesses import (
    UserAccessGroupCreate,
    ReportAccessGroupCreate,
    DocAccessGroupCreate,
)
from backend.schemas.users import UserLegalEntityCreate, UserLegalEntityUpdate
from backend.services import BaseService


class UserService(BaseService):
    def __init__(self, repository: UserRepository):
        super().__init__(repository)

    async def add_group_to_user(self, data: UserAccessGroupCreate):
        try:
            result = await self.repository.add_group_to_user(data.model_dump())
            return result
        except IntegrityError:
            await self.repository.session.rollback()
            raise HTTPException(
                status_code=400,
                detail=f"Error",
            )


class AccessGroupService(BaseService):
    pass


class UserAccessGroupService(BaseService):
    pass


class ReportAccessGroupService(BaseService):
    def __init__(self, repository: ReportAccessGroupRepository):
        super().__init__(repository)

    async def add_access(self, data: ReportAccessGroupCreate):
        try:
            result = await self.repository.add_access(data.model_dump())
            return result
        except IntegrityError:
            await self.repository.session.rollback()
            raise HTTPException(
                status_code=400,
                detail=f"Error",
            )


class DocAccessGroupService(BaseService):
    def __init__(self, repository: DocAccessGroupRepository):
        super().__init__(repository)

    async def add_access(self, data: DocAccessGroupCreate):
        try:
            result = await self.repository.add_access(data.model_dump())
            return result
        except IntegrityError:
            await self.repository.session.rollback()
            raise HTTPException(
                status_code=400,
                detail=f"Error",
            )


class UserLegalEntityService(BaseService):

    def __init__(
        self,
        repository: UserLegalEntityRepository,
        le_repo: LegalEntityRepository,
        user_repo: UserRepository,
    ):
        self.repository = repository
        self.le_repo = le_repo
        self.user_repo = user_repo

    async def _ensure_is_auchan(self, legal_entity_id: int) -> None:
        legal_entity = await self.le_repo.get_auchan_legal_entity(legal_entity_id)
        if not legal_entity:
            raise HTTPException(
                status_code=404,
                detail="Юр. особу не знайдено або вона не є юридичною особи ашан",
            )

    async def add_access(self, data: UserLegalEntityCreate) -> UserLegalEntity:
        await self._ensure_is_auchan(data.legal_entity_id)

        user = await self.user_repo.get_by_id(data.user_id)
        if not user:
            raise HTTPException(
                status_code=404,
                detail="Користувача не знайдено",
            )

        try:
            new_link = UserLegalEntity(**data.model_dump())
            result = await self.repository.create(new_link)
            return result
        except IntegrityError:
            await self.repository.rollback()
            raise HTTPException(
                status_code=400,
                detail="Такий зв'язок користувача та юрособи вже існує",
            )

    async def update_access(
        self, id_: int, data: UserLegalEntityUpdate
    ) -> UserLegalEntity:
        if data.legal_entity_id:
            await self._ensure_is_auchan(data.legal_entity_id)

        current_access = await self.repository.get_by_id(id_)
        if not current_access:
            raise HTTPException(
                status_code=404,
                detail="Зв'язок користувача та юридичної особи не знайдено",
            )

        try:
            update_data = data.model_dump(exclude_unset=True)
            result = await self.repository.update(
                instance=current_access, instance_update=update_data
            )
            return result
        except IntegrityError:
            await self.repository.rollback()
            raise HTTPException(
                status_code=400,
                detail="Неможливо оновити: такий зв'язок користувача та юрособи вже існує",
            )


class UiModuleService(BaseService):
    pass


class UiPageService(BaseService):
    pass


class AccessLevelUiModuleService(BaseService):
    pass


class UiOprerationService(BaseService):
    pass


class AccessLevelUiPageService(BaseService):
    pass


class AccessLevelService(BaseService):
    pass


class UiPermissionService(BaseService):
    async def get_permissions_for_user(self, user_id: int) -> dict:
        tabs_records = await self.repository.get_user_tabs(user_id)
        scopes_records = await self.repository.get_user_scopes(user_id)

        permissions = {"allowed_tabs": list(tabs_records), "scopes": {}}

        for module_name, page_name, operation_code in scopes_records:
            if module_name not in permissions["scopes"]:
                permissions["scopes"][module_name] = {}
            if page_name not in permissions["scopes"][module_name]:
                permissions["scopes"][module_name][page_name] = {}

            permissions["scopes"][module_name][page_name][operation_code] = True

        return permissions
