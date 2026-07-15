from datetime import date, datetime
from typing import List, Optional

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_serializer,
    field_validator,
    computed_field,
)

from backend.schemas.rosters import LegalEntityRead, DocSourceRead, DocTypeRead


class User(BaseModel):
    username: str = Field(..., examples=["ukr, example=ukr1234567"])
    full_name: str = Field(..., examples=["Full name, Іванов Іван"])
    email: str = Field(..., examples=["email, example=example@email.com"])


class DocBase(BaseModel):
    number: str = Field(..., examples=["str, length=128, unique"])
    status: str = Field(
        ...,
        examples=["waiting/ready/success/rejected, str, length=128"],
    )
    upload_method: str = Field(..., examples=["api/custom, str, length=128"])
    direction: str = Field(..., examples=["in/out/local, str, length=128"])
    external_id: str = Field(..., examples=["str, length=128"])
    doc_number: Optional[str] = Field(None, examples=["str, length=512, nullable"])
    name: Optional[str] = Field(None, examples=["str, length=512, nullable"])
    date: Optional[str] = Field(None, examples=["DD.MM.YYYY, nullable"])
    date_created: Optional[str] = Field(
        None, examples=["DD.MM.YYYY HH.NN.SS, nullable"]
    )


class DocUpdatePartial(BaseModel):
    status: Optional[str] = Field(
        None,
        examples=["waiting/ready/success/rejected, str, length=128, nullable"],
    )
    name: Optional[str] = Field(None, examples=["str, length=512, nullable"])
    file_path: Optional[str] = Field(None, examples=["str, length=512, nullable"])


class DocCreate(DocBase):
    pass


class DocLegalEntity(BaseModel):
    id: int
    name: str
    reg_number: int
    is_auchan: bool
    # legal_entity: Optional[LegalEntityRead] = None


class DocAdditionBase(BaseModel):
    status: Optional[str] = Field(None, examples=["str, length=128, nullable"])
    type: Optional[str] = Field(None, examples=["str, length=256, nullable"])
    amount: Optional[int] = Field(None, examples=["int, в копійках"])
    date_delivered: Optional[str] = Field(None, examples=["DD.MM.YYYY, nullable"])
    date_finished: Optional[str] = Field(None, examples=["DD.MM.YYYY, nullable"])

    @field_validator("date_delivered", "date_finished", mode="before")
    def parse_date(cls, value):
        if isinstance(value, datetime):
            try:
                return value.strftime("%d.%m.%Y %H:%M:%S")
            except ValueError:
                raise ValueError("Невірний формат дати.")
        return value


class DocRead(DocBase):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(...)
    created: str = Field(..., examples=["DD.MM.YYYY"])
    auchan_legal_entity: Optional[LegalEntityRead] = None
    legal_entities: Optional[list[DocLegalEntity]] = None
    doc_addition: Optional[DocAdditionBase] = None
    doc_sources: Optional[DocSourceRead] = None
    doc_type: Optional[DocTypeRead] = None
    site_info: str | None = None
    uploaded_by: Optional[User] = None
    can_delete: bool = False
    has_comments: bool

    @field_validator("date", "date_created", "created", mode="before")
    def parse_date(cls, value):
        if isinstance(value, datetime):
            try:
                return value.strftime("%d.%m.%Y")
            except ValueError:
                raise ValueError("Невірний формат дати.")
        elif isinstance(value, date):
            try:
                return value.strftime("%d.%m.%Y")
            except ValueError:
                raise ValueError("Невірний формат дати.")
        return value

    @computed_field
    @property
    def legal_entities_text(self) -> str:
        x = []
        for v in self.legal_entities:
            if not v.is_auchan:
                x.insert(0, v.name)
            else:
                x.append(v.name)
        s = ", ".join(x)
        return s

    @computed_field
    @property
    def legal_entity_reg_number(self) -> int:
        for v in self.legal_entities:
            if not v.is_auchan:
                return v.reg_number
        return self.legal_entities[0].reg_number


class DocPaginationRead(BaseModel):
    total: int
    page: int
    size: int
    total_pages: int
    items: List[DocRead]


class DocIds(BaseModel):
    id: list[int] = Field(..., examples=["list[int], example [1,2,3,4]"])
    file_type: list[str] = Field(..., examples=['list[str], example ["pdf", "zip"]'])


class DocCommentBase(BaseModel):
    text: str = Field(..., max_length=1024, examples=["Text"])


class DocCommentCreate(DocCommentBase):
    doc_id: int = Field(..., examples=["1"])


class DocCommentRead(DocCommentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime | None = Field(
        None, validation_alias="created", examples=["13.03.2026 10:46:32"]
    )
    updated_at: datetime | None = Field(
        None, validation_alias="updated", examples=["13.03.2026 10:46:32"]
    )
    doc_id: int
    author_name: Optional[str]
    origin: str = Field(default="manual", max_length=50)

    @field_serializer("created_at", "updated_at")
    def serialize_dates(self, value):
        if isinstance(value, datetime):
            return value.strftime("%d.%m.%Y %H:%M:%S")
        return value


class DocCommentUpdate(BaseModel):
    text: str = Field(..., max_length=1024, examples=["Updated comment text"])


class DocLegalEntityBase(BaseModel):
    pass


class DocGroupBase(BaseModel):
    name: str = Field(..., examples=["str, name"])
    description: Optional[str] = Field(None, examples=["str, description, nullable"])
    key: Optional[str] = Field(None, examples=["str, nullable"])


class DocGroupCreate(DocGroupBase):
    pass


class DocGroupUpdate(DocGroupBase):
    name: Optional[str] = Field(None, examples=["str, name, nullable"])


class DocGroupRead(DocGroupBase):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., examples=["int"])


class DocumentUploadSchema(BaseModel):
    auchan_legal_entity_id: int
    legal_entity_id: List[int]
    name: str
    doc_type_id: int
    direction: str
    date: datetime

    doc_number: Optional[str] = None
    supplier_id: List[int] = []
    amount: Optional[float] = None

    @field_validator("date", mode="before")
    @classmethod
    def parse_dates(cls, v):
        if isinstance(v, datetime):
            return v

        if not v or v == "string":
            return None

        try:
            return datetime.strptime(v, "%d.%m.%Y")
        except ValueError:
            raise ValueError(f"Дата '{v}' має бути у форматі dd.mm.yyyy")


class DocGroupTypeLinkBase(BaseModel):
    doc_type_id: int
    doc_group_id: int


class DocGroupTypeLinkCreate(DocGroupTypeLinkBase):
    pass


class DocGroupTypeLinkRead(DocGroupTypeLinkBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
