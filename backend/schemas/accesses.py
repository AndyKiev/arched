from typing import Optional
from pydantic import BaseModel, Field


class ReportGroup(BaseModel):
    name: str = Field(..., examples=["str"])
    key: str = Field(..., examples=["str"])
    id: int = Field(..., examples=["int"])


class DocGroup(BaseModel):
    name: str = Field(..., examples=["str, name"])
    description: Optional[str] = Field(None, examples=["str, description, nullable"])
    key: Optional[str] = Field(None, examples=["str, nullable"])
    id: int = Field(..., examples=["int"])


class AccessGroup(BaseModel):
    name: str = Field(..., examples=["group name"])
    description: Optional[str] = Field(None, examples=["group description"])
    id: int


class AccessGroupBase(BaseModel):
    name: str = Field(..., examples=["group name"])
    description: Optional[str] = Field(None, examples=["group description"])


class AccessGroupCreate(AccessGroupBase):
    pass


class AccessGroupUpdate(AccessGroupBase):
    name: Optional[str] = Field(None, examples=["group name"])


class ReportAccessGroup(BaseModel):
    id: int
    report_group_id: int = Field(..., examples=["id"])
    access_group_id: int = Field(..., examples=["id"])
    report_group: Optional[ReportGroup] = None


class DocAccessGroup(BaseModel):
    id: int
    doc_group_id: int = Field(..., examples=["id"])
    access_group_id: int = Field(..., examples=["id"])
    doc_group: Optional[DocGroup] = None


class AccessGroupRead(AccessGroupBase):
    id: int
    report_access_groups: Optional[list[ReportAccessGroup]] = None
    doc_access_groups: Optional[list[DocAccessGroup]] = None

    class Config:
        from_attributes = True


class UserAccessGroupBase(BaseModel):
    access_group_id: int
    access_group: Optional[AccessGroupBase] = None


class UserAccessGroupRead(UserAccessGroupBase):
    id: int

    class Config:
        from_attributes = True


class UserAccessGroupRead2(UserAccessGroupBase):
    user_access_group_id: int = Field(validation_alias="id")

    class Config:
        from_attributes = True


class UserAccessGroupBase(BaseModel):
    user_id: int = Field(..., examples=["id"])
    access_group_id: int = Field(..., examples=["id"])


class UserAccessGroupCreate(UserAccessGroupBase):
    pass


class ReportAccessGroupBase(BaseModel):
    report_group_id: int = Field(..., examples=["id"])
    access_group_id: int = Field(..., examples=["id"])


class ReportAccessGroupCreate(ReportAccessGroupBase):
    pass


class ReportAccessGroupRead(ReportAccessGroupBase):
    id: int
    report_group: Optional[ReportGroup] = None
    access_group: Optional[AccessGroup] = None

    class Config:
        from_attributes = True


class DocAccessGroupBase(BaseModel):
    doc_group_id: int = Field(..., examples=["id"])
    access_group_id: int = Field(..., examples=["id"])


class DocAccessGroupCreate(DocAccessGroupBase):
    pass


class DocAccessGroupRead(DocAccessGroupBase):
    id: int
    doc_group: Optional[DocGroup] = None
    access_group: Optional[AccessGroup] = None

    class Config:
        from_attributes = True
