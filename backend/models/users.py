from sqlalchemy import Column, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.models import Base, ReportComment, DocComment
from backend.models.mixins import IntIdPkMixin


class User(IntIdPkMixin, Base):

    username: Mapped[str] = mapped_column(String(64), unique=True)
    full_name: Mapped[str] = mapped_column(String(64))
    email: Mapped[str] = mapped_column(String(256), unique=True)

    comments: Mapped[list["DocComment"]] = relationship(back_populates="author")

    report_author: Mapped[list["ReportComment"]] = relationship(back_populates="author")

    documents: Mapped[list["Doc"]] = relationship(back_populates="uploaded_by")
    user_access_groups: Mapped[list["UserAccessGroup"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    access_groups: Mapped[list["AccessGroup"]] = relationship(
        secondary="user_access_groups",
        back_populates="users",
        viewonly=True,
        lazy="selectin",
    )
    legal_entities_access: Mapped[list["UserLegalEntity"]] = relationship(
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class UserLegalEntity(IntIdPkMixin, Base):
    __tablename__ = "user_legal_entities"

    user_id = Column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    legal_entity_id = Column(
        ForeignKey("legal_entities.id", ondelete="CASCADE"), primary_key=True
    )

    user: Mapped["User"] = relationship(lazy="selectin")
    legal_entity: Mapped["LegalEntity"] = relationship(lazy="selectin")
