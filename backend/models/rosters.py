from datetime import date, datetime
from typing import Optional

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.models.mixins import IntIdPkMixin
from backend.models import Base, doc_legal_entities, Report


class LegalEntity(IntIdPkMixin, Base):
    __tablename__ = "legal_entities"
    name: Mapped[str] = mapped_column(String(200))
    reg_number: Mapped[int] = mapped_column(Integer, unique=True, nullable=True)
    is_auchan: Mapped[bool] = mapped_column(Boolean, nullable=True)
    activated: Mapped[bool] = mapped_column(Boolean, default=True)
    method: Mapped[str] = mapped_column(String(200))

    # relationship
    suppliers: Mapped[list["Supplier"]] = relationship(
        back_populates="legal_entity",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="selectin",
    )
    docs: Mapped[list["Doc"]] = relationship(
        back_populates="auchan_legal_entity",
    )
    auchan_token: Mapped["AuchanToken"] = relationship(
        back_populates="legal_entity", uselist=False
    )
    docs2: Mapped[list["Doc"]] = relationship(
        secondary=doc_legal_entities,
        back_populates="legal_entities",
    )
    outgoing = relationship(
        "DocDirection", foreign_keys="DocDirection.sender_id", back_populates="sender"
    )
    incoming = relationship(
        "DocDirection",
        foreign_keys="DocDirection.receiver_id",
        back_populates="receiver",
    )
    reports: Mapped[list["Report"]] = relationship(
        back_populates="company",
    )


class Supplier(IntIdPkMixin, Base):
    supplier_code: Mapped[int] = mapped_column(Integer, nullable=True, unique=True)
    name: Mapped[str] = mapped_column(String(200))
    legal_entity_id: Mapped[int] = mapped_column(
        ForeignKey("legal_entities.id", ondelete="CASCADE"), index=True
    )

    # relationship
    legal_entity: Mapped["LegalEntity"] = relationship(
        back_populates="suppliers", lazy="selectin"
    )


class AuchanToken(IntIdPkMixin, Base):
    token: Mapped[str] = mapped_column(String(256))
    activate: Mapped[bool] = mapped_column(Boolean, default=False)
    description: Mapped[str] = mapped_column(String(256), nullable=True)

    # foreign key
    legal_entity_id: Mapped[int] = mapped_column(ForeignKey("legal_entities.id"))

    # relationship
    legal_entity: Mapped["LegalEntity"] = relationship(back_populates="auchan_token")


class Site(IntIdPkMixin, Base):
    __tablename__ = "sites"

    code: Mapped[str] = mapped_column(String(13))
    name: Mapped[str] = mapped_column(String(256))
    short_name: Mapped[str] = mapped_column(String(8))

    # Relationships
    doc_sources_links: Mapped[list["DocSourcesSitesLink"]] = relationship(
        back_populates="site"
    )


class Gln(IntIdPkMixin, Base):
    __tablename__ = "glns"

    gln: Mapped[str] = mapped_column(String(13), unique=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False)

    # Relationships
    doc_sources_links: Mapped[list["DocSourcesSitesLink"]] = relationship(
        back_populates="gln"
    )


class DocSourcesSitesLink(IntIdPkMixin, Base):
    __tablename__ = "doc_sources_sites_link"

    site_id: Mapped[int] = mapped_column(ForeignKey("sites.id"))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # foreign key
    auchan_legal_entity_id: Mapped[int] = mapped_column(ForeignKey("legal_entities.id"))
    doc_source_id: Mapped[int] = mapped_column(ForeignKey("doc_sources.id"))
    gln_id: Mapped[int] = mapped_column(ForeignKey("glns.id"))

    # Relationships
    site: Mapped["Site"] = relationship(back_populates="doc_sources_links")
    gln: Mapped["Gln"] = relationship(back_populates="doc_sources_links")

    __table_args__ = (
        UniqueConstraint(
            "site_id",
            "doc_source_id",
            "auchan_legal_entity_id",
            "gln_id",
            name="uq_doc_sources_sites_link",
        ),
    )


class DocSiteLink(IntIdPkMixin, Base):
    __tablename__ = "doc_site_link"

    # foreign key
    site_sender_gln_id: Mapped[int] = mapped_column(ForeignKey("glns.id"))
    site_recepient_gln_id: Mapped[int] = mapped_column(ForeignKey("glns.id"))
    doc: Mapped[int] = mapped_column(ForeignKey("docs.id"))


class DiscrepancyType(IntIdPkMixin, Base):
    __tablename__ = "discrepancy_types"

    name: Mapped[str] = mapped_column(String(128), unique=True)


class Reconciliation(IntIdPkMixin, Base):
    __tablename__ = "reconciliations"

    check_date: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.now, onupdate=datetime.now
    )
    period_start: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    period_end: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    discrepancies_count: Mapped[int] = mapped_column(Integer, default=0)
    total_checked: Mapped[int] = mapped_column(Integer)

    # ForeignKeys
    doc_source_id: Mapped[int] = mapped_column(ForeignKey("doc_sources.id"))
    discrepancy_type_id: Mapped[int] = mapped_column(ForeignKey("discrepancy_types.id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))

    # Relations
    details: Mapped[list["DiscrepancyDetail"]] = relationship(
        back_populates="reconciliation", cascade="all, delete-orphan"
    )
    discrepancy_type: Mapped["DiscrepancyType"] = relationship()
    user: Mapped["User"] = relationship()
    doc_source: Mapped["DocSource"] = relationship()


class DiscrepancyDetail(IntIdPkMixin, Base):
    __tablename__ = "discrepancy_details"

    external_id: Mapped[str] = mapped_column(String(255), index=True)
    item_name: Mapped[Optional[str]] = mapped_column(String(255))
    legal_entity_reg_number: Mapped[Optional[str]] = mapped_column(String(20))
    legal_entity_name: Mapped[Optional[str]] = mapped_column(String(255))
    provider_upload_date: Mapped[Optional[datetime]] = mapped_column(DateTime)

    reconciliation_id: Mapped[int] = mapped_column(ForeignKey("reconciliations.id"))
    doc_source_id: Mapped[int] = mapped_column(ForeignKey("doc_sources.id"))

    reconciliation: Mapped["Reconciliation"] = relationship(back_populates="details")
    doc_source: Mapped["DocSource"] = relationship()
