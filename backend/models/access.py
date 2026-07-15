from sqlalchemy import Boolean, String, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.models.base import Base
from backend.models.mixins import IntIdPkMixin


class UserAccessGroup(IntIdPkMixin, Base):

    __table_args__ = (UniqueConstraint("user_id", "access_group_id"),)

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))

    access_group_id: Mapped[int] = mapped_column(
        ForeignKey("access_groups.id", ondelete="CASCADE")
    )

    user: Mapped["User"] = relationship(
        back_populates="user_access_groups",
        lazy="selectin",
    )

    access_group: Mapped["AccessGroup"] = relationship(
        back_populates="user_access_groups",
        lazy="selectin",
    )


class ReportAccessGroup(IntIdPkMixin, Base):

    __table_args__ = (UniqueConstraint("report_group_id", "access_group_id"),)

    report_group_id: Mapped[int] = mapped_column(
        ForeignKey("report_groups.id", ondelete="CASCADE")
    )

    access_group_id: Mapped[int] = mapped_column(
        ForeignKey("access_groups.id", ondelete="CASCADE")
    )

    report_group: Mapped["ReportGroup"] = relationship(
        back_populates="report_access_groups",
        lazy="selectin",
    )

    access_group: Mapped["AccessGroup"] = relationship(
        back_populates="report_access_groups",
        lazy="selectin",
    )


class DocAccessGroup(IntIdPkMixin, Base):

    __table_args__ = (UniqueConstraint("doc_group_id", "access_group_id"),)

    doc_group_id: Mapped[int] = mapped_column(
        ForeignKey("doc_groups.id", ondelete="CASCADE")
    )

    access_group_id: Mapped[int] = mapped_column(
        ForeignKey("access_groups.id", ondelete="CASCADE")
    )

    doc_group: Mapped["DocGroup"] = relationship(
        back_populates="doc_access_group",
        lazy="selectin",
    )

    access_group: Mapped["AccessGroup"] = relationship(
        back_populates="doc_access_groups",
        lazy="selectin",
    )


class AccessGroup(IntIdPkMixin, Base):

    name: Mapped[str] = mapped_column(String(128), unique=True)
    description: Mapped[str] = mapped_column(String(256), nullable=True)

    access_level_id: Mapped[int] = mapped_column(
        ForeignKey("access_levels.id", ondelete="CASCADE"), nullable=True
    )

    access_level: Mapped["AccessLevel"] = relationship(
        back_populates="access_groups", lazy="selectin"
    )

    user_access_groups: Mapped[list["UserAccessGroup"]] = relationship(
        back_populates="access_group",
        cascade="all, delete-orphan",
    )

    users: Mapped[list["User"]] = relationship(
        secondary="user_access_groups",
        back_populates="access_groups",
        viewonly=True,
        lazy="selectin",
    )

    report_access_groups: Mapped[list["ReportAccessGroup"]] = relationship(
        back_populates="access_group",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    report_groups: Mapped[list["ReportGroup"]] = relationship(
        secondary="report_access_groups",
        back_populates="access_groups",
        viewonly=True,
    )

    doc_access_groups: Mapped[list["DocAccessGroup"]] = relationship(
        back_populates="access_group",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class AccessLevel(IntIdPkMixin, Base):
    name: Mapped[str] = mapped_column(String(128), unique=True)
    description: Mapped[str] = mapped_column(String(256), nullable=True)

    access_groups: Mapped[list["AccessGroup"]] = relationship(
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    ui_modules: Mapped[list["AccessLevelUiModule"]] = relationship(
        back_populates="access_level",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    ui_pages: Mapped[list["AccessLevelUiPage"]] = relationship(
        back_populates="access_level",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class UiModule(IntIdPkMixin, Base):
    # directories, documents, reports...
    name: Mapped[str] = mapped_column(String(128), nullable=True)

    pages: Mapped[list["UiPage"]] = relationship(
        back_populates="module",
        cascade="all, delete-orphan",
    )

    access_levels: Mapped[list["AccessLevelUiModule"]] = relationship(
        back_populates="module", cascade="all, delete-orphan"
    )


class UiPage(IntIdPkMixin, Base):
    # sites, legal_entities...

    __table_args__ = (UniqueConstraint("module_id", "name"),)

    module_id: Mapped[int] = mapped_column(
        ForeignKey("ui_modules.id", ondelete="CASCADE")
    )
    name: Mapped[str] = mapped_column(String(128), nullable=True)

    module: Mapped["UiModule"] = relationship(
        back_populates="pages",
        lazy="selectin",
    )

    access_levels: Mapped[list["AccessLevelUiPage"]] = relationship(
        back_populates="page", cascade="all, delete-orphan"
    )


class AccessLevelUiModule(IntIdPkMixin, Base):
    __table_args__ = (UniqueConstraint("access_level_id", "module_id"),)

    access_level_id: Mapped[int] = mapped_column(
        ForeignKey("access_levels.id", ondelete="CASCADE")
    )
    module_id: Mapped[int] = mapped_column(
        ForeignKey("ui_modules.id", ondelete="CASCADE")
    )

    access_level: Mapped["AccessLevel"] = relationship(
        back_populates="ui_modules",
        lazy="selectin",
    )
    module: Mapped["UiModule"] = relationship(
        back_populates="access_levels",
        lazy="selectin",
    )


class AccessLevelUiPage(IntIdPkMixin, Base):
    __table_args__ = (UniqueConstraint("access_level_id", "page_id", "operation_id"),)

    access_level_id: Mapped[int] = mapped_column(
        ForeignKey("access_levels.id", ondelete="CASCADE")
    )
    page_id: Mapped[int] = mapped_column(ForeignKey("ui_pages.id", ondelete="CASCADE"))

    operation_id: Mapped[int] = mapped_column(
        ForeignKey("ui_operations.id", ondelete="CASCADE")
    )

    access_level: Mapped["AccessLevel"] = relationship(
        back_populates="ui_pages",
        lazy="selectin",
    )
    page: Mapped["UiPage"] = relationship(
        back_populates="access_levels",
        lazy="selectin",
    )

    operation: Mapped["UiOperation"] = relationship(
        lazy="selectin",
    )


class UiOperation(IntIdPkMixin, Base):
    __tablename__ = "ui_operations"

    #'view', 'create'
    code: Mapped[str] = mapped_column(String(50), unique=True)
