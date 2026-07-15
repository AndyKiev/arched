from datetime import datetime

from sqlalchemy import (
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    func,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.models.mixins import IntIdPkMixin
from backend.models import Base, DocSource

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from backend.models import LegalEntity, User


class ReportGroup(IntIdPkMixin, Base):
    name: Mapped[str] = mapped_column(String(255), unique=True)
    key: Mapped[str] = mapped_column(String(255), unique=True)

    report_names: Mapped[list["ReportName"]] = relationship(
        back_populates="report_group", cascade="none"
    )

    report_access_groups: Mapped[list["ReportAccessGroup"]] = relationship(
        back_populates="report_group",
        cascade="all, delete-orphan",
    )

    access_groups: Mapped[list["AccessGroup"]] = relationship(
        secondary="report_access_groups",
        back_populates="report_groups",
        viewonly=True,
    )


class ReportName(IntIdPkMixin, Base):
    name: Mapped[str] = mapped_column(String(255), unique=True)

    report_group_id: Mapped[int] = mapped_column(ForeignKey("report_groups.id"))

    report_group: Mapped["ReportGroup"] = relationship(
        back_populates="report_names", lazy="selectin"
    )

    report_codes: Mapped[list["ReportCode"]] = relationship(
        back_populates="report_name", cascade="none"
    )


class ReportCode(IntIdPkMixin, Base):
    code: Mapped[str] = mapped_column(String(255), unique=True)

    report_name_id: Mapped[int] = mapped_column(ForeignKey("report_names.id"))

    report_name: Mapped["ReportName"] = relationship(
        back_populates="report_codes", cascade="none", lazy="selectin"
    )
    reports: Mapped[list["Report"]] = relationship(
        back_populates="report_code",
    )


class Report(IntIdPkMixin, Base):

    number: Mapped[str] = mapped_column(String(128), unique=True)  # auto generate
    status: Mapped[str] = mapped_column(
        String(128)
    )  # waiting, ready, success, rejected
    upload_method: Mapped[str] = mapped_column(
        String(128), default="api"
    )  # api, custom
    external_id: Mapped[str] = mapped_column(String(128), unique=True)  # CODE
    external_ids: Mapped[str] = mapped_column(
        String(512), unique=True
    )  # CODE + CODES children reports
    name: Mapped[str] = mapped_column(String(512))  # NAME
    period: Mapped[int] = mapped_column(
        Integer
    )  # PERTYPE Тип періоду (див документацію)
    date: Mapped[Date] = mapped_column(
        Date, nullable=True
    )  # PERDATE Дата періода: перше число останнього місяця в звітному періоді
    file_path: Mapped[str] = mapped_column(String(512), nullable=True)
    created: Mapped[DateTime] = mapped_column(DateTime, server_default=func.now())
    date_create: Mapped[DateTime] = mapped_column(DateTime)
    date_mod: Mapped[DateTime] = mapped_column(DateTime)
    date_update: Mapped[DateTime] = mapped_column(DateTime)
    date_accept: Mapped[Date] = mapped_column(Date, nullable=True)

    # foreign key
    doc_source_id: Mapped[int] = mapped_column(ForeignKey("doc_sources.id"))
    company_id: Mapped[int] = mapped_column(ForeignKey("legal_entities.id"))
    report_code_id: Mapped[int] = mapped_column(ForeignKey("report_codes.id"))

    # relationship
    doc_sources: Mapped["DocSource"] = relationship(
        back_populates="reports", lazy="selectin"
    )
    company: Mapped["LegalEntity"] = relationship(
        back_populates="reports", lazy="selectin"
    )
    report_code: Mapped["ReportCode"] = relationship(
        back_populates="reports", lazy="selectin"
    )
    report_comments: Mapped["ReportComment"] = relationship(
        back_populates="reports", lazy="selectin"
    )

    @property
    def has_comments(self) -> bool:
        return bool(self.report_comments)


class ReportComment(IntIdPkMixin, Base):
    text: Mapped[str] = mapped_column(String(1024))
    created: Mapped[DateTime] = mapped_column(DateTime, default=datetime.now)
    author_name = mapped_column(String(255), nullable=True)
    origin = mapped_column(String(50), nullable=False)
    updated: Mapped[DateTime] = mapped_column(
        DateTime, nullable=True, default=None, onupdate=datetime.now
    )
    # foreign key
    report_id: Mapped[str] = mapped_column(ForeignKey("reports.id", ondelete="CASCADE"))
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=True)

    # relationship
    reports: Mapped["Report"] = relationship(back_populates="report_comments")
    author: Mapped["User"] = relationship(back_populates="report_author")

    __table_args__ = (
        UniqueConstraint(
            "text", "report_id", "created", name="uq_text_reportid_created"
        ),
    )
