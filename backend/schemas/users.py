from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, computed_field

from backend.config.permissions import ROLE_PERMISSIONS, deep_merge_permissions
from backend.schemas.accesses import UserAccessGroupRead2
from backend.schemas.reports import ReportGroupRead
from backend.schemas.documents import DocGroupRead
from backend.schemas.rosters import (
    LegalEntityRead,
    LegalEntitySmallRead,
    ReconciliationResponse,
)

# class AccessGroupBase(BaseModel):
#     name: str = Field(..., examples=["group name"])
#     description: Optional[str] = Field(None, examples=["group description"])
#
#
# class AccessGroupCreate(AccessGroupBase):
#     pass
#
#
# class AccessGroupUpdate(AccessGroupBase):
#     name: Optional[str] = Field(None, examples=["group name"])


# class ReportAccessGroup(BaseModel):
#     id: int
#     report_group_id: int = Field(..., examples=["id"])
#     access_group_id: int = Field(..., examples=["id"])
#     report_group: Optional[ReportGroupRead] = None
#
#
# class AccessGroupRead(AccessGroupBase):
#     id: int
#     report_access_groups: Optional[list[ReportAccessGroup]] = None
#
#     class Config:
#         from_attributes = True


class UserLoginBase(BaseModel):
    username: str = Field(..., examples=["ukr, example=ukr1234567"])
    full_name: str = Field(..., examples=["Full name, Іванов Іван"])
    email: str = Field(..., examples=["email, example=example@email.com"])
    group: Optional[list[str]] = None
    id: int


# class UserAccessGroupBase(BaseModel):
#     access_group_id: int
#     access_group: Optional[AccessGroupBase] = None
#
#
# class UserAccessGroupRead(UserAccessGroupBase):
#     id: int
#
#     class Config:
#         from_attributes = True
#
#
# class UserAccessGroupRead2(UserAccessGroupBase):
#     user_access_group_id: int = Field(validation_alias="id")
#
#     class Config:
#         from_attributes = True


class UIPermissions(BaseModel):
    allowed_tabs: list[str]
    scopes: dict


class UserBase(BaseModel):
    username: str = Field(..., examples=["ukr, example=ukr1234567"])
    full_name: str = Field(..., examples=["Full name, Іванов Іван"])
    email: str = Field(..., examples=["email, example=example@email.com"])


class UserCreate(UserBase):
    pass


class UserUpdate(BaseModel):
    username: Optional[str] = Field(None, examples=["ukr1234567"])
    full_name: Optional[str] = Field(None, examples=["Full name"])
    email: Optional[str] = Field(None, examples=["example@email.com"])


class UserLegalEntityBase(BaseModel):
    user_id: int
    legal_entity_id: int


class UserLegalEntityCreate(UserLegalEntityBase):
    pass


class UserLegalEntityRead(BaseModel):
    id: int
    legal_entity: Optional[LegalEntityRead] = None

    class Config:
        from_attributes = True


class UserLegalEntityReadSmall(BaseModel):
    id: int
    legal_entity: Optional[LegalEntitySmallRead] = None

    class Config:
        from_attributes = True


class UserLegalEntityUpdate(BaseModel):
    legal_entity_id: int


class UserLegalEntityDelete(BaseModel):
    id: int


class UserRead(UserBase):
    user_access_groups: Optional[list[UserAccessGroupRead2]] = None
    legal_entities_access: Optional[list[UserLegalEntityReadSmall]] = None
    id: int

    class Config:
        from_attributes = True

    @computed_field
    @property
    def group(self) -> list:
        lst = []
        if self.user_access_groups:
            for group in self.user_access_groups:
                lst.append(group.access_group.name)
        return lst

    @computed_field
    @property
    def ui_permissions(self) -> UIPermissions:
        merged_tabs = set()
        merged_scopes = {}

        if self.user_access_groups:
            for ug in self.user_access_groups:
                group_name = ug.access_group.name

                perms = ROLE_PERMISSIONS.get(group_name, {"tabs": set(), "scopes": {}})
                merged_tabs.update(perms["tabs"])
                deep_merge_permissions(merged_scopes, perms["scopes"])

        return UIPermissions(allowed_tabs=list(merged_tabs), scopes=merged_scopes)


ReconciliationResponse.model_rebuild()

# class UserAccessGroupBase(BaseModel):
#     user_id: int = Field(..., examples=["id"])
#     access_group_id: int = Field(..., examples=["id"])
#
#
# class UserAccessGroupCreate(UserAccessGroupBase):
#     pass
#
#
# class ReportAccessGroupBase(BaseModel):
#     report_group_id: int = Field(..., examples=["id"])
#     access_group_id: int = Field(..., examples=["id"])
#
#
# class ReportAccessGroupCreate(ReportAccessGroupBase):
#     pass
#
#
# class ReportAccessGroupRead(ReportAccessGroupBase):
#     id: int
#     report_group: Optional[ReportGroupRead] = None
#     access_group: Optional[AccessGroupRead] = None
#
#     class Config:
#         from_attributes = True
#
#
# class DocAccessGroupBase(BaseModel):
#     doc_group_id: int = Field(..., examples=["id"])
#     access_group_id: int = Field(..., examples=["id"])
#
#
# class DocAccessGroupCreate(DocAccessGroupBase):
#     pass
#
#
# class DocAccessGroupRead(DocAccessGroupBase):
#     id: int
#     doc_group: Optional[DocGroupRead] = None
#     access_group: Optional[AccessGroupRead] = None
#
#     class Config:
#         from_attributes = True


class UiModuleShort(BaseModel):
    id: int
    name: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


class UiPageShort(BaseModel):
    id: int
    name: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


class UiOperationShort(BaseModel):
    id: int
    code: str
    model_config = ConfigDict(from_attributes=True)


class AccessLevelUiModuleRead(BaseModel):
    id: int
    access_level_id: int
    module_id: int
    module: Optional[UiModuleShort] = None
    model_config = ConfigDict(from_attributes=True)


class AccessLevelUiModuleCreate(BaseModel):
    access_level_id: int
    module_id: int


class AccessLevelUiPageRead(BaseModel):
    id: int
    access_level_id: int
    page_id: int
    operation_id: int
    page: Optional[UiPageShort] = None
    operation: Optional[UiOperationShort] = None
    model_config = ConfigDict(from_attributes=True)


class AccessLevelUiPageCreate(BaseModel):
    access_level_id: int
    page_id: int
    operation_id: int


class AccessLevelRead(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    ui_modules: list[AccessLevelUiModuleRead] = []
    ui_pages: list[AccessLevelUiPageRead] = []
    model_config = ConfigDict(from_attributes=True)


class AccessLevelCreate(BaseModel):
    name: str
    description: Optional[str] = None


class AccessLevelUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class UiModuleRead(BaseModel):
    id: int
    name: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


class UiModuleCreate(BaseModel):
    name: Optional[str] = None


class UiModuleUpdate(BaseModel):
    name: Optional[str] = None


class UiPageRead(BaseModel):
    id: int
    module_id: int
    name: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


class UiPageCreate(BaseModel):
    module_id: int
    name: Optional[str] = None


class UiPageUpdate(BaseModel):
    module_id: Optional[int] = None
    name: Optional[str] = None


class UiOperationRead(BaseModel):
    id: int
    code: str
    model_config = ConfigDict(from_attributes=True)


class UiOperationCreate(BaseModel):
    code: str


class UiOperationUpdate(BaseModel):
    code: Optional[str] = None


class PageOperationItem(BaseModel):
    page_id: int
    operation_id: int


class AccessLevelPermissionsUpdate(BaseModel):
    module_ids: list[int] = []
    page_operations: list[PageOperationItem] = []
