from datetime import date, datetime
from enum import Enum
from typing import Optional

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_serializer,
    field_validator,
    computed_field,
)


class ReportGroupBase(BaseModel):
    name: str = Field(..., examples=["str"])
    key: str = Field(..., examples=["str"])


class ReportGroupCreate(ReportGroupBase):
    pass


class ReportGroupUpdate(ReportGroupBase):
    name: Optional[str] = Field(None, examples=["str"])
    key: Optional[str] = Field(None, examples=["str"])


class ReportGroupRead(ReportGroupBase):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., examples=["int"])


class ReportNameBase(BaseModel):
    name: str = Field(..., examples=["str"])
    report_group_id: int = Field(..., examples=["int"])


class ReportNameCreate(ReportNameBase):
    pass


class ReportNameUpdate(ReportNameBase):
    name: Optional[str] = Field(None, examples=["str"])
    report_group_id: Optional[int] = Field(None, examples=["int"])


class ReportNameRead(ReportNameBase):
    model_config = ConfigDict(from_attributes=True)
    report_group: Optional[ReportGroupRead] = None
    id: int = Field(..., examples=["int"])


class ReportNameSmallRead(ReportNameBase):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., examples=["int"])


class ReportCodeBase(BaseModel):
    code: str = Field(..., examples=["str"])
    report_name_id: int = Field(..., examples=["int"])


class ReportCodeCreate(ReportCodeBase):
    pass


class ReportCodeUpdate(ReportCodeBase):
    code: Optional[str] = Field(None, examples=["str"])
    report_name_id: Optional[int] = Field(None, examples=["int"])


class ReportCodeRead(ReportCodeBase):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., examples=["int"])
    report_name: Optional[ReportNameSmallRead] = None


class ReportCodeSmallRead(ReportCodeBase):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., examples=["int"])


class Period(BaseModel):
    start: str = Field(..., examples=["DD.MM.YYYY"])
    end: str = Field(..., examples=["DD.MM.YYYY"])


class Pagination(BaseModel):
    page: int = Field(1, ge=1)
    size: int = Field(10, ge=1, le=100)


class ReportSortFields(str, Enum):
    report_name = "report_name"
    report_code = "report_code"
    legal_entity_reg_number = "legal_entity_reg_number"
    date_created = "date_created"
    period_type = "period_type"
    report_date = "report_date"
    report_year = "report_year"


class SortOrder(str, Enum):
    asc = "asc"
    desc = "desc"


class Sorting(BaseModel):
    sort_by: Optional[ReportSortFields] = Field(
        default=ReportSortFields.report_date, description="Поле для сортування"
    )
    sort_order: Optional[SortOrder] = Field(
        default=SortOrder.desc, description="Напрямок"
    )


class ReportRequestBody(BaseModel):
    doc_source_id: int = Field(default=3)
    company_id: int = Field(3599, alias="auchan_legal_entity_id")
    report_code_id: list[int] = Field(
        None, examples=["list[report_code_id], nullable=True"]
    )
    report_name_id: list[int] = Field(
        None, examples=["list[report_name_id], nullable=True"]
    )
    report_group_id: Optional[int] = Field(
        None, examples=["int, report_group_id, nullable"]
    )
    period_type: list[int] = Field(
        None,
        examples=[
            "list[int], nullable=True, 0 місячний,10 квартальний,20 піврічний,25 9 місяців,30 річний"
        ],
    )

    period_date: list[Period] = None
    pagination: Pagination
    sorting: Optional[Sorting] = None


class ReportDownloadBody(BaseModel):
    doc_source_id: int = Field(default=3)
    company_id: int = Field(3599, alias="auchan_legal_entity_id")
    report_group_id: Optional[int] = Field(
        None, examples=["int, report_group_id, nullable"]
    )
    report_code_id: list[int] = Field(
        None, examples=["list[report_code_id], nullable=True"]
    )
    report_name_id: list[int] = Field(
        None, examples=["list[report_name_id], nullable=True"]
    )
    period_type: list[int] = Field(
        None,
        examples=[
            "list[int], nullable=True, 0 місячний,10 квартальний,20 піврічний,25 9 місяців,30 річний"
        ],
    )
    period_date: list[Period] = None


class ReportDownloadIds(BaseModel):
    ids: list[int] = Field(..., examples=["list[int]"])


class ReportBase(BaseModel):
    status: str = Field(
        ...,
        examples=["waiting/ready/success/rejected, str, length=128"],
    )
    upload_method: str = Field(..., examples=["api/custom, str, length=128"])
    external_id: str = Field(..., examples=["str, length=128"])
    name: str = Field(..., examples=["str, length=512"])
    period: int = Field(exclude=True)
    date: str = Field(..., examples=["DD.MM.YYYY"])
    created: str = Field(..., examples=["DD.MM.YYYY HH.NN.SS"])
    doc_source_id: int = Field(..., examples=["int"])
    company_id: int = Field(..., examples=["int"], alias="auchan_legal_entity_id")
    report_code_id: int = Field(..., examples=["int"])
    report_code: Optional[ReportCodeSmallRead] = Field(exclude=True)
    date_create: str = Field(..., examples=["DD.MM.YYYY"])
    date_accept: Optional[str] = Field(..., examples=["DD.MM.YYYY"])


class Company(BaseModel):
    reg_number: int


class ReportRead(ReportBase):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)
    has_comments: bool
    id: int = Field(..., examples=["int"])
    company: Optional[Company] = Field(exclude=True)

    @field_validator("date", "created", "date_create", "date_accept", mode="before")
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
    def code(self) -> str:
        return self.report_code.code

    @computed_field
    @property
    def report_year(self) -> str:
        return str(self.date)[-4:]

    @computed_field
    @property
    def type(self) -> str:
        return "Звіт"

    @computed_field
    @property
    def auchan_legal_entity_code(self) -> int:
        return self.company.reg_number

    @computed_field
    @property
    def period_name(self) -> str:
        return {
            0: "місячний",
            10: "квартальний",
            20: "піврічний",
            25: "9 місяців",
            30: "річний",
        }[self.period]


class ReportPagination(BaseModel):
    page: int
    size: int
    total: int
    total_pages: int
    items: list[ReportRead]


class ReportCommentBase(BaseModel):
    text: str = Field(..., max_length=1024, examples=["Text"])


class ReportCommentCreate(ReportCommentBase):
    report_id: int = Field(..., examples=["1"])


class ReportCommentRead(ReportCommentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime | None = Field(
        None, validation_alias="created", examples=["13.03.2026 10:46:32"]
    )
    updated_at: datetime | None = Field(
        None, validation_alias="updated", examples=["13.03.2026 10:46:32"]
    )
    report_id: int
    author_name: Optional[str]
    origin: str = Field(default="manual", max_length=50)

    @field_serializer("created_at", "updated_at")
    def serialize_dates(self, value):
        if isinstance(value, datetime):
            return value.strftime("%d.%m.%Y %H:%M:%S")
        return value


class ReportCommentUpdate(ReportCommentBase):
    text: str = Field(..., max_length=1024, examples=["Updated comment text"])
