from sqlalchemy import Sequence
from sqlalchemy.orm import Mapped, declared_attr, mapped_column


class IntIdPkMixin:
    @declared_attr
    def id(cls) -> Mapped[int]:
        sequence_name = f"{cls.__tablename__}_seq"
        return mapped_column(
            primary_key=True,
            autoincrement=False,
            server_default=Sequence(sequence_name).next_value(),
        )


# class IntIdPkMixin:
#     @declared_attr
#     def id(cls) -> Mapped[int]:
#         column_base_name = cls.__tablename__.rstrip("s")
#         sequence_name = f"{cls.__tablename__}_seq"
#         column_name = f"{column_base_name}_id"
#
#         return mapped_column(
#             column_name,
#             primary_key=True,
#             autoincrement=True,
#             server_default=Sequence(sequence_name, start=1, increment=1).next_value(),
#         )
