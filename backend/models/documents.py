from datetime import datetime
from typing import List

from sqlalchemy import (
    String,
    Integer,
    Date,
    ForeignKey,
    DateTime,
    Boolean,
    UniqueConstraint,
    func,
    Column,
    Table,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from backend.models.base import Base
from backend.models.mixins import IntIdPkMixin

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from backend.models import (
        LegalEntity,
        Report,
    )


class BaseDoc(IntIdPkMixin, Base):
    name: Mapped[str] = mapped_column(String(128))
    doc_type_id: Mapped[int] = mapped_column(Integer)
    doc_sourse_id: Mapped[int] = mapped_column(Integer)
    created: Mapped[Date] = mapped_column(Date, nullable=True)


class DocType(IntIdPkMixin, Base):
    name: Mapped[str] = mapped_column(String(128), unique=True)
    description: Mapped[str] = mapped_column(String(256), nullable=True)

    # relationship
    link: Mapped["DocGroupDocTypeLink"] = relationship(back_populates="doc_type")
    docs: Mapped[List["Doc"]] = relationship(back_populates="doc_type")
    doc_types_by_source: Mapped[list["DocTypesBySource"]] = relationship(
        back_populates="doc_type", cascade="all, delete-orphan", lazy="selectin"
    )


class DocGroup(IntIdPkMixin, Base):
    name: Mapped[str] = mapped_column(String(128), unique=True)
    description: Mapped[str] = mapped_column(String(512), nullable=True)
    key: Mapped[str] = mapped_column(String(128), nullable=True)

    # relationship
    link: Mapped["DocGroupDocTypeLink"] = relationship(back_populates="doc_group")
    doc_access_group: Mapped["DocAccessGroup"] = relationship(
        back_populates="doc_group", cascade="all, delete-orphan"
    )


class DocGroupDocTypeLink(IntIdPkMixin, Base):
    # foreign key
    doc_type_id: Mapped[int] = mapped_column(ForeignKey("doc_types.id"))
    doc_group_id: Mapped[int] = mapped_column(ForeignKey("doc_groups.id"))

    # relationship
    doc_type: Mapped["DocType"] = relationship(back_populates="link")
    doc_group: Mapped["DocGroup"] = relationship(back_populates="link")


doc_legal_entities = Table(
    "doc_legal_entities",
    Base.metadata,
    Column("doc_id", ForeignKey("docs.id", ondelete="CASCADE"), primary_key=True),
    Column(
        "legal_entity_id",
        ForeignKey("legal_entities.id", ondelete="CASCADE"),
        primary_key=True,
    ),
)


class Doc(IntIdPkMixin, Base):

    number: Mapped[str] = mapped_column(String(128), unique=True)  # we generate

    # waiting, ready, success, rejected
    status: Mapped[str] = mapped_column(String(128))

    # api, custom
    upload_method: Mapped[str] = mapped_column(String(128), default="api")

    # in, out, internal
    direction: Mapped[str] = mapped_column(String(128))

    # "id": "991d4bfc-b5b0-4117-a712-c87f0a041f01",
    external_id: Mapped[str] = mapped_column(String(128), unique=True)

    # "number": null, number - зовнішній номер документу; null or value
    doc_number: Mapped[str] = mapped_column(String(512), nullable=True)

    # "title": "2249_2646_Додаток Екстранет_2026",
    name: Mapped[str] = mapped_column(String(512))

    # "date": date|null, дата документа
    date: Mapped[Date] = mapped_column(Date, nullable=True)

    # дата завантаження документа
    date_created: Mapped[DateTime] = mapped_column(DateTime, nullable=True)

    file_path: Mapped[str] = mapped_column(String(512), nullable=True)

    created: Mapped[DateTime] = mapped_column(DateTime, server_default=func.now())

    # foreign key
    doc_source_id: Mapped[int] = mapped_column(ForeignKey("doc_sources.id"))
    doc_type_id: Mapped[int] = mapped_column(ForeignKey("doc_types.id"))
    auchan_legal_entity_id: Mapped[int] = mapped_column(ForeignKey("legal_entities.id"))
    gln_id: Mapped[int] = mapped_column(ForeignKey("glns.id"), nullable=True)
    uploader_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=True)

    # relationship
    doc_sources: Mapped["DocSource"] = relationship(
        back_populates="docs", lazy="selectin"
    )
    doc_type: Mapped["DocType"] = relationship(back_populates="docs", lazy="selectin")
    auchan_legal_entity: Mapped["LegalEntity"] = relationship(
        back_populates="docs",
        lazy="selectin",
    )
    comments: Mapped[List["DocComment"]] = relationship(
        back_populates="doc",
        lazy="selectin",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    doc_addition: Mapped["DocAddition"] = relationship(
        back_populates="doc",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    legal_entities: Mapped[list["LegalEntity"]] = relationship(
        secondary=doc_legal_entities,
        back_populates="docs2",
        lazy="selectin",
        passive_deletes=True,
    )
    directions: Mapped[list["DocDirection"]] = relationship(
        "DocDirection",
        back_populates="doc",
        lazy="selectin",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    uploaded_by: Mapped[list["User"]] = relationship(
        "User", back_populates="documents", lazy="selectin"
    )

    @property
    def has_comments(self) -> bool:
        return bool(self.comments)


class DocAddition(IntIdPkMixin, Base):

    # "status": 7002, in Vchasno
    status: Mapped[str] = mapped_column(String(128))

    # "type": null, назва (тип) документу (довільний), наприклад "Реалізація товарів і послуг". Може бути null.
    type: Mapped[str] = mapped_column(String(256), nullable=True)

    # "amount": null, - сума документу (ціле число в копійках); value or null
    amount: Mapped[int] = mapped_column(Integer, nullable=True)

    # date_delivered - дата отримання документу
    date_delivered: Mapped[DateTime] = mapped_column(DateTime, nullable=True)

    # "date_finished": null,    # дата завершення документу
    date_finished: Mapped[DateTime] = mapped_column(DateTime, nullable=True)

    # "is_archived": false,   перебуває в архіві
    is_archived: Mapped[bool] = mapped_column(Boolean, nullable=True)

    # parent, children - інформація по дочірнім документам, при використанні параметру
    # "parent": (null or str) "c08d534c-7af4-445c-9cbf-16ece1701697", (string) ID документу
    parent: Mapped[str] = mapped_column(String(128), nullable=True)

    # "children": [str | null]
    children: Mapped[str] = mapped_column(String(128), nullable=True)

    # foreign key
    doc_id: Mapped[int] = mapped_column(
        ForeignKey("docs.id", ondelete="CASCADE"), unique=True
    )

    # relationship
    doc: Mapped["Doc"] = relationship(back_populates="doc_addition")


class DocSource(IntIdPkMixin, Base):
    name: Mapped[str] = mapped_column(String(128), unique=True)
    has_owner: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=text("0")
    )
    # relationship
    docs: Mapped[List["Doc"]] = relationship(back_populates="doc_sources")
    doc_types_by_source: Mapped["DocTypesBySource"] = relationship(
        back_populates="doc_source", cascade="all, delete-orphan"
    )
    reports: Mapped[List["Report"]] = relationship(back_populates="doc_sources")


class DocComment(IntIdPkMixin, Base):
    text: Mapped[str] = mapped_column(String(1024))
    created: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.now, nullable=False
    )
    author_name = Column(String(255), nullable=True)
    origin = Column(String(50), nullable=False)
    updated: Mapped[datetime] = mapped_column(
        DateTime, nullable=True, default=None, onupdate=datetime.now
    )
    # foreign key
    doc_id: Mapped[str] = mapped_column(ForeignKey("docs.id", ondelete="CASCADE"))
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=True)

    # relationship
    doc: Mapped["Doc"] = relationship(back_populates="comments")
    author: Mapped["User"] = relationship(back_populates="comments")

    __table_args__ = (
        UniqueConstraint("text", "doc_id", "created", name="uq_text_docid_created"),
    )


class DocTypesBySource(IntIdPkMixin, Base):
    external_code: Mapped[str] = mapped_column(String(32), nullable=True)
    external_name: Mapped[str] = mapped_column(String(128), nullable=True)
    external_status: Mapped[str] = mapped_column(String(128), nullable=True)
    direction: Mapped[str] = mapped_column(String(128))
    activated: Mapped[bool] = mapped_column(Boolean, default=True)

    # foreign key
    doc_source_id: Mapped[int] = mapped_column(ForeignKey("doc_sources.id"))
    doc_type_id: Mapped[int] = mapped_column(ForeignKey("doc_types.id"))

    # relationship
    doc_source: Mapped["DocSource"] = relationship(
        back_populates="doc_types_by_source",
        lazy="selectin",
    )
    doc_type: Mapped["DocType"] = relationship(
        back_populates="doc_types_by_source",
        lazy="selectin",
    )


class DocDirection(IntIdPkMixin, Base):
    doc_id = Column(ForeignKey("docs.id", ondelete="CASCADE"), unique=True)
    sender_id = Column(ForeignKey("legal_entities.id"))
    receiver_id = Column(ForeignKey("legal_entities.id"))

    doc = relationship("Doc", back_populates="directions")
    sender: Mapped["LegalEntity"] = relationship(
        "LegalEntity", foreign_keys=[sender_id], back_populates="outgoing"
    )
    receiver: Mapped["LegalEntity"] = relationship(
        "LegalEntity", foreign_keys=[receiver_id], back_populates="incoming"
    )
