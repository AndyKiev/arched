import asyncio
import datetime
import shutil
from typing import Any
from uuid import uuid4

import aiofiles
from anyio import Path
from fastapi import HTTPException, status
from sqlalchemy import Row, RowMapping, Sequence
from sqlalchemy.exc import IntegrityError

from backend.config.logger import Logger
from backend.config.user_groups import ADMIN, ADMIN_USER, CONT_MANAGERS, MANAGERS
from backend.models.documents import Doc
from backend.repositories.documents import DocGroupRepository
from backend.schemas.documents import DocumentUploadSchema
from backend.services.base_service import BaseCommentService, BaseService

from backend.config.config import settings

logger = Logger(__name__).get_logger()


class DocService(BaseService):
    async def get_all(
        self,
        user,
        params: dict | None = None,
        page: int | None = None,
        size: int | None = None,
        sort_by: str | None = None,
        sort_order: str = "asc",
    ) -> Sequence[Row[Any] | RowMapping | Any]:

        if page is not None and size is not None:
            skip = (page - 1) * size
            items, total = await self.repository.get_all(
                params, skip=skip, limit=size, sort_by=sort_by, sort_order=sort_order
            )
            total_pages = (total + size - 1) // size if size > 0 else 0
        else:
            items = await self.repository.get_all(
                params, sort_by=sort_by, sort_order=sort_order
            )

        is_admin = "admin" in user.group

        for item in items:
            setattr(
                item,
                "can_delete",
                (
                    (is_admin or getattr(item, "uploader_id", None) == user.id)
                    and item.doc_sources.has_owner == True
                ),
            )

        if page is not None and size is not None:
            return {
                "total": total,
                "page": page,
                "size": size,
                "total_pages": total_pages,
                "items": items,
            }

        return items

    async def get_by_ids(self, ids: list[int]) -> list[Doc]:
        return await self.repository.get_by_ids(ids)

    async def upload_document(
        self, file, upload_data: DocumentUploadSchema, uploader_id: int
    ) -> Doc:
        try:
            doc_type = await self.repository.get_doc_type_by_id(upload_data.doc_type_id)
            doc_type_name = doc_type.name if doc_type else "Unknown"

            generated_number = str(uuid4())

            all_entity_ids = list(upload_data.legal_entity_id)
            if upload_data.auchan_legal_entity_id:
                all_entity_ids.append(upload_data.auchan_legal_entity_id)

            companies = await self.repository.get_legal_entities_by_ids(all_entity_ids)

            payload = upload_data.model_dump()
            payload["name"] = payload.pop("name")
            payload["date"] = payload.pop("date", None)
            payload["doc_number"] = payload.pop("doc_number", None)

            payload.update(
                {
                    "number": generated_number,
                    "status": "ready",
                    "upload_method": "manual",
                    "date_created": datetime.datetime.now(),
                    "doc_source_id": 5,
                    "type": doc_type_name,
                    "external_id": generated_number,
                    "legal_entities": companies,
                    "uploader_id": uploader_id,
                }
            )

            new_doc = await self.repository.create_manual_document(payload)

            save_dir = settings.file_storage.path
            await self.save_file_to_storage(new_doc, save_dir, file)

            await self.repository.commit()

            return new_doc
        except Exception as e:
            await self.repository.rollback()
            raise e

    async def save_file_to_storage(self, doc_data, save_dir, file):
        file_path_to_save = f"{doc_data.doc_type_id:03d}/{doc_data.doc_source_id:02d}/{doc_data.date:%Y%m%d}/{doc_data.number}/"
        file_path_to_db = f"{doc_data.doc_type_id:03d}/{doc_data.doc_source_id:02d}/{doc_data.date:%Y%m%d}/doc_num/"

        full_save_path = Path(save_dir) / file_path_to_save

        await full_save_path.mkdir(parents=True, exist_ok=True)

        filename = f"{doc_data.name}.pdf"
        target_file = full_save_path / filename

        content = await file.read()

        if not content.startswith(b"%PDF"):
            raise ValueError("Неправильний формат файлу. Очікується PDF.")

        if b"%%EOF" not in content[-1024:]:
            raise ValueError("PDF файл пошкоджено або завантажено не повністю.")

        async with aiofiles.open(target_file, mode="wb") as file_object:
            await file_object.write(content)

        doc_data.file_path = f"{file_path_to_db}{filename}"
        doc_data.status = "success"

    async def _delete_physical_folder(
        self, file_path_str: str | None, doc_number: str | None, username: str
    ) -> None:
        if not file_path_str:
            return

        try:
            if doc_number:
                file_path_str = file_path_str.replace("doc_num", str(doc_number))

            first_file_path = file_path_str.split(";")[0]
            relative_folder = Path(first_file_path).parent

            base_storage_path = Path(settings.file_storage.path)
            folder_to_delete = base_storage_path / relative_folder

            if (
                folder_to_delete
                and await folder_to_delete.exists()
                and await folder_to_delete.is_dir()
            ):
                await asyncio.to_thread(
                    shutil.rmtree, folder_to_delete, ignore_errors=True
                )
                logger.info(
                    f"📁 {username}: файли документа видалено з {folder_to_delete}"
                )

        except Exception as e:
            logger.info(
                f"❌ {username}: помилка фізичного видалення папки {folder_to_delete}: {e}"
            )

    async def delete_document(self, doc_id: int, current_user: Any) -> None:
        doc = await self.repository.get_by_id(doc_id)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Документ не знайдено"
            )

        user_groups = set(getattr(current_user, "group", []))

        has_role_permission = bool(
            set(ADMIN + ADMIN_USER + CONT_MANAGERS) & user_groups
        )
        is_owner = getattr(doc, "uploader_id", None) == current_user.id

        if not (has_role_permission or is_owner):
            logger.warning(
                f" {current_user.username}: спроба видалити чужий документ ID {doc_id}"
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="У вас немає прав на видалення цього документа",
            )

        file_path_str = getattr(doc, "file_path", None)
        doc_number = getattr(doc, "number", None)

        await self.repository.delete(doc)

        await self._delete_physical_folder(
            file_path_str, doc_number, current_user.username
        )


class DocCommentService(BaseCommentService):
    pass


class DocGroupService(BaseService):
    def __init__(self, repository: DocGroupRepository):
        super().__init__(repository)

    async def get_access_doc_groups(self, user_id: int):
        try:
            result = await self.repository.get_access_doc_groups(user_id)
            return result
        except IntegrityError:
            await self.repository.session.rollback()
            raise HTTPException(
                status_code=400,
                detail="Error",
            )


class DocGroupTypeLinkService(BaseService):
    pass
