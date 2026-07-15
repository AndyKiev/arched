from datetime import datetime

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    computed_field,
    field_serializer,
    field_validator,
)
from typing import Any, Optional


class LegalEntityBase(BaseModel):
    name: str = Field(..., examples=["str, max_length=200"])
    reg_number: Optional[int] = Field(None, examples=["int, nullable"])
    is_auchan: Optional[bool] = Field(None, examples=["bool"])
    activated: Optional[bool] = Field(None, examples=["bool"])
    method: Optional[str] = Field(None, examples=["auto/custom"])
    model_config = ConfigDict(from_attributes=True)


class LegalEntityRead(LegalEntityBase):
    id: int = Field(..., examples=["int"])
    reg_number: Optional[str] = Field(None, examples=["str"])

    @field_validator("reg_number", mode="before")
    def parse_value(cls, value):
        if value is None:
            return "-"
        return str(value)


class LegalEntitySmallRead(BaseModel):
    id: int = Field(..., examples=["int"])
    name: str = Field(..., examples=["str, max_length=200"])


class LegalEntityPartialUpdate(BaseModel):
    name: Optional[str] = Field(None, examples=["str, max_length=200"])
    reg_number: Optional[int] = Field(None, examples=["int, nullable"])
    is_auchan: Optional[bool] = Field(None, examples=["bool"])
    activated: Optional[bool] = Field(None, examples=["bool"])
    method: Optional[str] = Field(None, examples=["don't send"])


class LegalEntityCreate(LegalEntityBase):
    method: Optional[str] = Field(None, examples=["don't send"])


class SupplierBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    supplier_code: Optional[int] = Field(None, examples=["str, nullable"])
    name: str = Field(..., examples=["str, max_length=200"])
    legal_entity_id: int = Field(..., examples=["int, LegalEntity.id"])


class SupplierSmallRead(SupplierBase):
    id: int = Field(..., examples=["int"])


class SupplierBigRead(SupplierBase):
    id: int = Field(..., examples=["int"])
    legal_entity: Optional[LegalEntityBase] = Field(exclude=True)

    @computed_field
    @property
    def legal_entity_reg_number(self) -> str:
        value = self.legal_entity.reg_number
        return str(value) if value is not None else "-"


class SupplierCreate(SupplierBase):
    model_config = ConfigDict(from_attributes=True)

    supplier_code: Optional[int] = Field(None, description="Код постачальника")
    name: str = Field(..., min_length=1, max_length=200, description="Назва компанії")
    legal_entity_id: int = Field(..., description="ID юридичної особи")


class SupplierUpdate(SupplierBase):
    supplier_code: Optional[int] = Field(None, description="Новий код")
    name: Optional[str] = Field(
        None, min_length=1, max_length=200, description="Нова назва"
    )
    legal_entity_id: Optional[int] = Field(None, description="Нова юр. особа")


class DocSourceBase(BaseModel):
    name: str = Field(..., examples=["str, max_length=128"])


class DocSourceCreate(DocSourceBase):
    pass


class DocSourceUpdatePartial(DocSourceBase):
    pass


class DocSourceRead(DocSourceBase):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., examples=["int"])
    has_owner: bool


class DocTypeBase(BaseModel):
    name: str = Field(..., examples=["str, max_length=128"])
    description: Optional[str] = Field(None, examples=["str, max_length=256, nullable"])


class DocTypeCreate(DocTypeBase):
    pass


class DocTypeUpdatePartial(DocTypeBase):
    name: Optional[str] = Field(None, examples=["str, max_length=128"])


class DocTypeRead(DocTypeBase):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., examples=["int"])


class DocTypesBySourceBase(BaseModel):
    external_code: Optional[str] = Field(None, examples=["str, nullable"])
    external_name: Optional[str] = Field(
        None, examples=["str, max_length=128, nullable"]
    )
    external_status: Optional[str] = Field(
        None, examples=["str, max_length=128, nullable"]
    )
    direction: Optional[str] = Field(None, examples=["str, max_length=128"])
    activated: Optional[bool] = Field(None, examples=["bool, default=True"])
    doc_source_id: int = Field(..., examples=["int"])
    doc_type_id: int = Field(..., examples=["int"])


class DocTypesBySourceCreate(DocTypesBySourceBase):
    pass


class DocTypesBySourceUpdatePartial(BaseModel):
    external_code: Optional[str] = Field(None, examples=["str, nullable"])
    external_status: Optional[str] = Field(
        None, examples=["str, max_length=128, nullable"]
    )
    direction: Optional[str] = Field(None, examples=["in/out/both, str, nullable"])
    activated: Optional[bool] = Field(None, examples=["bool, nullable"])


class DocTypesBySourceRead(DocTypesBySourceBase):
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., examples=["int"])

    doc_source: Optional[DocSourceRead] = None
    doc_type: Optional[DocTypeRead] = None


class DocTypeLargeRead(DocTypeBase):
    doc_types_by_source: list[DocTypesBySourceRead] = None
    model_config = ConfigDict(from_attributes=True)
    id: int = Field(..., examples=["int"])


class SiteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    code: str
    short_name: str


class SiteCreate(BaseModel):
    code: str
    name: str
    short_name: str


class GlnRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    gln: str
    is_active: bool


class GlnCreate(BaseModel):
    gln: str = Field(..., min_length=13, max_length=13)


class SiteGlnLinkCreate(BaseModel):
    site_id: int
    gln_id: int
    auchan_legal_entity_id: int
    doc_source_id: int


class StatusUpdate(BaseModel):
    is_active: bool


class SiteGlnLinkRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    site_id: int
    site_name: str
    auchan_legal_entity_id: int
    auchan_legal_entity_name: str
    doc_source_id: int
    doc_source_name: str
    gln_id: int
    gln_value: str
    is_active: bool


def parse_custom_date(v: Any) -> datetime:
    if isinstance(v, datetime):
        return v
    if isinstance(v, str):
        try:
            return datetime.strptime(v, "%d.%m.%Y")
        except ValueError:
            raise ValueError(
                "Дата має бути у форматі дд.мм.рррр (наприклад, 27.05.2026)"
            )
    raise ValueError("Некоректний формат дати")


def serialize_custom_date(dt: datetime) -> str:
    return dt.strftime("%d.%m.%Y")


class DiscrepancyTypeBase(BaseModel):
    name: str

    model_config = ConfigDict(from_attributes=True)


class DiscrepancyTypeResponse(DiscrepancyTypeBase):
    id: int


class ReconciliationRunRequest(BaseModel):
    doc_source_id: int
    discrepancy_type_id: int
    from_date: datetime | None = Field(
        None, json_schema_extra={"type": "string", "example": "27.05.2026"}
    )
    to_date: datetime | None = Field(
        None, json_schema_extra={"type": "string", "example": "27.05.2026"}
    )

    @field_validator("from_date", "to_date", mode="before")
    @classmethod
    def convert_input_date(cls, v):
        if v is None or v == "":
            return None
        return parse_custom_date(v)


class ReconciliationResponse(BaseModel):
    id: int
    doc_source_id: int
    discrepancy_type_id: int
    period_start: datetime = Field(
        ..., json_schema_extra={"type": "string", "example": "27.05.2026"}
    )
    period_end: datetime = Field(
        ..., json_schema_extra={"type": "string", "example": "27.05.2026"}
    )
    discrepancies_count: int
    check_date: datetime = Field(
        ..., json_schema_extra={"type": "string", "example": "27.05.2026"}
    )
    user: "UserBase"
    doc_source: DocSourceBase
    discrepancy_type: DiscrepancyTypeBase
    model_config = ConfigDict(from_attributes=True)

    @field_serializer("period_start", "period_end", "check_date")
    def serialize_dates(self, dt: datetime) -> str:
        return serialize_custom_date(dt)


class DiscrepancyDetailResponse(BaseModel):
    id: int
    reconciliation_id: int
    doc_source_id: int
    external_id: str
    item_name: str
    legal_entity_reg_number: Optional[str] = None
    legal_entity_name: Optional[str] = None
    provider_upload_date: datetime | None = Field(
        None, json_schema_extra={"type": "string", "example": "27.05.2026"}
    )
    doc_source: DocSourceBase
    model_config = ConfigDict(from_attributes=True)

    @field_serializer("provider_upload_date")
    def serialize_detail_dates(self, dt: datetime) -> str:
        if dt is None or dt == "":
            return None
        return serialize_custom_date(dt)


class ProviderStat(BaseModel):
    name: str
    value: str


class SummaryBlock(BaseModel):
    total_value: str
    providers: list[ProviderStat]


class ReconciliationSummaryResponse(BaseModel):
    total_requests: SummaryBlock
    matches: SummaryBlock
    discrepancies: SummaryBlock
