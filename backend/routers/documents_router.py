import json
import os
import smtplib
import zipfile

from datetime import datetime, timedelta
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from io import BytesIO

from starlette import status
from typing import Annotated, Literal
from urllib.parse import quote

from fastapi import APIRouter, Depends, Form, Request, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.params import File
from fastapi.responses import FileResponse, StreamingResponse
from pydantic_core import ValidationError
from sqlalchemy.exc import IntegrityError

from backend.auth.dependencies import current_user_by_token, require_groups
from backend.config import (
    settings,
    db_exception,
    ADMIN_USER,
    ADMIN,
    CONT_MANAGERS,
    MANAGERS,
    SPECIALISTS,
)
from backend.models import Doc, User, DocGroup
from backend.schemas.documents import (
    DocCommentCreate,
    DocPaginationRead,
    DocRead,
    DocUpdatePartial,
    DocIds,
    DocCommentRead,
    DocCommentUpdate,
    DocGroupRead,
    DocGroupCreate,
    DocGroupUpdate,
    DocumentUploadSchema,
    DocGroupTypeLinkCreate,
    DocGroupTypeLinkRead,
)
from backend.services.documents import (
    DocService,
    DocCommentService,
    DocGroupService,
    DocGroupTypeLinkService,
)
from backend.routers.dependencies import (
    get_doc_comment_service,
    get_doc_service,
    get_doc_by_id,
    get_doc_group_service,
    get_doc_group_by_id,
    get_doc_group_type_link_service,
)
from backend.config.logger import Logger
from backend.utils.base.documents import (
    _check_file_type,
    _convert_to_pdf,
    create_excel,
    doc_to_excel,
)

logger = Logger(__name__).get_logger()
router = APIRouter(prefix=settings.api_prefix.documents, tags=["Documents"])


def get_day_end(day: datetime):
    day_end = day + timedelta(days=1)
    return day_end


def chunked(data, size):
    for i in range(0, len(data), size):
        yield data[i : i + size]


@router.get(
    "",
    response_model=DocPaginationRead,
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def get_docs(
    request: Request,
    service: Annotated[DocService, Depends(get_doc_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    page: int = Query(1, gt=0, description="Номер сторінки (починаючи з 1)"),
    size: int = Query(10, gt=0, le=100, description="Кількість записів на сторінку"),
    sort_by: Literal[
        "doc_name",
        "doc_date",
        "doc_number",
        "date_created",
        "legal_entity_reg_number",
        "legal_entities_text",
        "doc_type_name",
        "doc_source_name",
        "doc_amount",
    ] = None,
    sort_order: Literal["asc", "desc"] = "asc",
    number: str = Query(
        None, description="внутрішні номери документів (напр. b001-badf, b002-badf)"
    ),
    doc_number: str = Query(None, description="номер документа (напр. АБ12345)"),
    direction: str = Query(None, description="in/out/internal"),
    date_from: str = Query(None, description="Дата документа з ... (напр. 01.12.2025)"),
    date_to: str = Query(None, description="Дата документа по ... (напр. 02.12.2025)"),
    date_created_from: str = Query(
        None, description="Дата завантаження документа з ... (напр. 01.12.2025)"
    ),
    date_created_to: str = Query(
        None, description="Дата завантаження документа по ... (напр. 02.12.2025)"
    ),
    doc_source_id: str = Query(None, description="список doc_source_id (напр. 1,2,3)"),
    doc_type_id: str = Query(None, description="список doc_type_id (напр. 1,2,3)"),
    doc_group_id: int = Query(None, description="doc_group_id"),
    auchan_legal_entity_id: str = Query(
        ..., description="список legal_entity_id (напр. 1,2,3)"
    ),
    legal_entity_id: list[int] = Query(
        None, description="список legal_entity_id (напр. [1,2,3])"
    ),
    name: str = Query(None, description="Назва документа"),
    amount: int = Query(None, description="Сума"),
    amount_from: int = Query(None, description="Сума від"),
    amount_to: int = Query(None, description="Сума до"),
    supplier_id: list[int] = Query(None, description="list[1,2,3]"),
    supplier_code: list[int] = Query(None, description="list[1,2,3]"),
    site_id: list[int] = Query(None, description="list[1,2,3]"),
):
    parameters = {"user_id": user.id}
    if number:
        number = number.replace(" ", "")
        parameters["number"] = [v for v in number.split(",")]
    if doc_number:
        parameters["doc_number"] = [v for v in doc_number.split(",")]
    if direction:
        direction = direction.replace(" ", "")
        parameters["direction"] = direction
    if date_from:
        parameters["date_from"] = datetime.strptime(date_from, "%d.%m.%Y")
    if date_to:
        parameters["date_to"] = datetime.strptime(date_to, "%d.%m.%Y")
    if date_created_from and date_created_to:
        parameters["date_created_from"] = datetime.strptime(
            date_created_from, "%d.%m.%Y"
        )
        parameters["date_created_to"] = get_day_end(
            datetime.strptime(date_created_to, "%d.%m.%Y")
        )
    if doc_source_id:
        doc_source_id = doc_source_id.replace(" ", "")
        parameters["doc_source_id"] = [v for v in doc_source_id.split(",")]
    if doc_type_id:
        doc_type_id = doc_type_id.replace(" ", "")
        parameters["doc_type_id"] = [v for v in doc_type_id.split(",")]
    if auchan_legal_entity_id:
        auchan_legal_entity_id = auchan_legal_entity_id.replace(" ", "")
        parameters["auchan_legal_entity_id"] = [
            int(v) for v in auchan_legal_entity_id.split(",")
        ]
    if legal_entity_id:
        parameters["legal_entity_id"] = legal_entity_id
    if name:
        parameters["name"] = name
    if amount:
        parameters["amount"] = amount
    elif amount_from and amount_to:
        parameters["amount_from"] = amount_from
        parameters["amount_to"] = amount_to
    if supplier_id:
        parameters["supplier_id"] = supplier_id
    if supplier_code:
        parameters["supplier_code"] = supplier_code
    if site_id:
        parameters["site_id"] = site_id
    if doc_group_id:
        parameters["doc_group_id"] = doc_group_id

    logger.info(f"🔎 {user.username}: запит списку документів. Параметри: {parameters}")
    result = await service.get_all(
        params=parameters,
        page=page,
        size=size,
        sort_by=sort_by,
        sort_order=sort_order,
        user=user,
    )

    if not result["items"]:
        logger.warning(
            f"⚠️ {user.username}: документи не знайдено. Параметри: {parameters}"
        )
        raise HTTPException(
            status_code=status.HTTP_204_NO_CONTENT,
            detail=settings.exc_desc.general.not_exist,
        )

    logger.info(f"✅ {user.username}: отримано {len(result['items'])} записів")
    return result


@router.patch(
    "",
    response_model=DocRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def update_docs(
    request: Request,
    doc_update: DocUpdatePartial,
    doc: Annotated[
        Doc,
        Depends(get_doc_by_id),
    ],
    doc_service: Annotated[DocService, Depends(get_doc_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"📝 {user.username}: оновлення док. ID {doc.id}")
    try:
        res = await doc_service.update(model=doc, model_update=doc_update, partial=True)
        logger.info(f"✅ {user.username}: док. ID {doc.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка IntegrityError ID {doc.id}: {e}")
        raise settings.exc_desc.general.exist


# TODO переробити як в Звітах
@router.post(
    "/download",
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def download_files(
    request: Request,
    list_id: DocIds,
    service: Annotated[DocService, Depends(get_doc_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):

    available_types = list_id.file_type
    list_id_raw = [int(i) for i in list_id.id]
    parameters = {"id": list_id_raw, "user_id": user.id}

    logger.info(f"📥 {user.username}: завантаження архіву ID: {list_id_raw}")
    items = await service.get_all(user, parameters)

    if not items:
        logger.warning(f"⚠️ {user.username}: файли не знайдено. ID: {list_id_raw}")
        raise HTTPException(
            status_code=status.HTTP_204_NO_CONTENT,
            detail=settings.exc_desc.general.not_exist,
        )

    files = []

    for item in items:
        i = item.file_path.replace("doc_num", item.number)
        files.extend(i.split(";"))

    FILES_DIR = settings.file_storage.path

    zip_buffer = BytesIO()

    with zipfile.ZipFile(zip_buffer, "w", compression=zipfile.ZIP_DEFLATED) as zip_file:
        for file in files:
            path = os.path.join(FILES_DIR, file)
            file_name = file.split("/")[-1]
            file_type = file.split(".")[-1].lower()
            if _check_file_type(file_type, available_types):
                zip_file.write(path, arcname=file_name)

    zip_buffer.seek(0)

    time_ = datetime.now().strftime("%Y%m%d_%H%M%S")
    name = f"{time_}_doc_archive.zip"
    attachment = f"attachment; filename={name}"

    logger.info(f"✅ {user.username}: архів сформовано: {name}")
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": attachment},
    )


# TODO переробити як в Звітах
@router.post(
    "/send_letter",
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def send_letter(
    request: Request,
    list_id: DocIds,
    service: Annotated[DocService, Depends(get_doc_service)],
    email: str = Query(None, description="Можна додати email до завантаження"),
    user: Annotated[User, None] = Depends(current_user_by_token),
):
    list_id_raw = [int(i) for i in list_id.id]
    parameters = {"id": list_id_raw, "user_id": user.id}

    logger.info(f"📧 {user.username}: відправка пошти для ID: {list_id_raw}")
    items = await service.get_all(user, parameters)

    if not items:
        logger.warning(f"⚠️ {user.username}: документи для пошти не знайдено")
        raise HTTPException(
            status_code=status.HTTP_204_NO_CONTENT,
            detail=settings.exc_desc.general.not_exist,
        )

    files = []
    for item in items:
        i = item.file_path.replace("doc_num", item.number)
        files.extend(i.split(";"))

    FILES_DIR = settings.file_storage.path

    count = 0
    time_ = datetime.now().strftime("%Y%m%d_%H%M%S")
    title = datetime.now().strftime("%d.%m.%Y %H:%M:%S")

    for file_part in chunked(files, 20):
        count += 1

        buffer = BytesIO()
        with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as zip_file:
            for file in file_part:
                path = os.path.join(FILES_DIR, file)
                file_name = file.split("/")[-1]
                zip_file.write(path, arcname=file_name)

        buffer.seek(0)

        destination = [user.email]
        if email:
            destination.append(email)

        try:
            msg = MIMEMultipart()
            msg["Subject"] = f"Архів документів {title} (частина {count})"
            msg["From"] = settings.email.sender
            msg["To"] = ", ".join(destination)
            msg.attach(
                MIMEText(
                    "Добрий день. Запитуваний вами перелік документів у вкладенні.",
                )
            )

            part = MIMEApplication(buffer.read(), Name=os.path.basename("archive.zip"))
            name = f"{time_}_doc_archive({count}).zip"
            part["Content-Disposition"] = f"attachment; filename={name}"
            msg.attach(part)

            conn = smtplib.SMTP(host=settings.email.host)
            conn.login(settings.email.login, settings.email.password)
            conn.set_debuglevel(False)

            try:
                conn.sendmail("doc_archive@auchan.ua", destination, msg.as_string())
                logger.info(
                    f"✉️ {user.username}: лист ч.{count} відправлено на {destination}"
                )
            finally:
                conn.quit()

        except Exception as e:
            logger.error(f"❌ {user.username}: помилка пошти: {e}")
            print(f"error {e}")

        else:
            print("mail was sent successfully")

    return "success"


@router.get(
    "/{doc_id}/preview",
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def get_document(
    request: Request,
    doc_id: int,
    service: Annotated[DocService, Depends(get_doc_service)],
    user: Annotated[User, Depends(current_user_by_token)],
) -> FileResponse:

    logger.info(f"🖼️ {user.username}: прев'ю ID {doc_id}")
    item = await service.get_single(doc_id)

    if not item:
        logger.warning(f"⚠️ {user.username}: док. ID {doc_id} не знайдено")
        raise HTTPException(
            status_code=status.HTTP_204_NO_CONTENT,
            detail=settings.exc_desc.general.not_exist,
        )

    files = item.file_path.replace("doc_num", item.number).split(";")

    target_file = (
        next((p for p in files if ".doc.pdf" in p.lower()), None)
        or next((p for p in files if p.lower().endswith(".pdf")), None)
        or next((p for p in files if not p.lower().endswith(".zip")), None)
    )
    FILES_DIR = settings.file_storage.path

    path = os.path.join(FILES_DIR, target_file)

    if path.endswith(".pdf"):
        disposition = "inline"
        media_type = "application/pdf"
    elif path.endswith((".doc", ".docx")):
        try:
            pdf_stream, pdf_name = pdf_stream, pdf_name = await run_in_threadpool(
                _convert_to_pdf, path
            )

            logger.info(f"✅ {user.username}: PDF конвертовано ID {doc_id}")
            return StreamingResponse(
                pdf_stream,
                media_type="application/pdf",
                headers={"Content-Disposition": f"inline; filename={quote(pdf_name)}"},
            )

        except Exception as e:
            logger.exception(
                f"❌ {user.username}: помилка конвертації ID {doc_id}: {e}"
            )
            raise HTTPException(
                status_code=500, detail=f"Помилка конвертації документа: {str(e)}"
            )

    else:
        logger.warning(f"⚠️ {user.username}: непідтримуваний файл прев'ю ID {doc_id}")
        raise HTTPException(
            status_code=415, detail="Тип файлу не підтримується для прев'ю."
        )

    return FileResponse(
        path=path,
        media_type=media_type,
        headers={
            "Content-Disposition": f"{disposition}; filename={quote(target_file)}"
        },
    )


@router.get(
    "/report/all",
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def get_reports(
    request: Request,
    service: Annotated[DocService, Depends(get_doc_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    sort_by: Literal[
        "doc_name",
        "doc_date",
        "doc_number",
        "date_created",
        "legal_entity_reg_number",
        "legal_entities_text",
        "doc_type_name",
        "doc_source_name",
        "amount",
        "direction",
    ] = None,
    sort_order: Literal["asc", "desc"] = "asc",
    number: str = Query(
        None, description="внутрішні номери документів (напр. b001-badf, b002-badf)"
    ),
    doc_number: str = Query(None, description="номер документа (напр. АБ12345)"),
    direction: str = Query(None, description="in/out/internal"),
    date_from: str = Query(None, description="Дата документа з ... (напр. 01.12.2025)"),
    date_to: str = Query(None, description="Дата документа по ... (напр. 02.12.2025)"),
    date_created_from: str = Query(
        None, description="Дата завантаження документа з ... (напр. 01.12.2025)"
    ),
    date_created_to: str = Query(
        None, description="Дата завантаження документа по ... (напр. 02.12.2025)"
    ),
    doc_source_id: str = Query(None, description="список doc_source_id (напр. 1,2,3)"),
    doc_group_id: int = Query(None, description="doc_group_id"),
    doc_type_id: str = Query(None, description="список doc_type_id (напр. 1,2,3)"),
    auchan_legal_entity_id: str = Query(
        ..., description="список legal_entity_id (напр. 1,2,3)"
    ),
    legal_entity_id: list[int] = Query(
        None, description="список legal_entity_id (напр. [1,2,3])"
    ),
    name: str = Query(None, description="Назва документа"),
    amount: int = Query(None, description="Сума"),
    amount_from: int = Query(None, description="Сума від"),
    amount_to: int = Query(None, description="Сума до"),
    supplier_id: list[int] = Query(None, description="list[1,2,3]"),
    supplier_code: list[int] = Query(None, description="list[1,2,3]"),
):
    parameters = {"user_id": user.id}
    if number:
        number = number.replace(" ", "")
        parameters["number"] = [v for v in number.split(",")]
    if doc_number:
        parameters["doc_number"] = [v for v in doc_number.split(",")]
    if direction:
        direction = direction.replace(" ", "")
        parameters["direction"] = direction
    if date_from:
        parameters["date_from"] = datetime.strptime(date_from, "%d.%m.%Y")
    if date_to:
        parameters["date_to"] = datetime.strptime(date_to, "%d.%m.%Y")
    if date_created_from and date_created_to:
        parameters["date_created_from"] = datetime.strptime(
            date_created_from, "%d.%m.%Y"
        )
        parameters["date_created_to"] = get_day_end(
            datetime.strptime(date_created_to, "%d.%m.%Y")
        )
    if doc_source_id:
        doc_source_id = doc_source_id.replace(" ", "")
        parameters["doc_source_id"] = [v for v in doc_source_id.split(",")]
    if doc_type_id:
        doc_type_id = doc_type_id.replace(" ", "")
        parameters["doc_type_id"] = [v for v in doc_type_id.split(",")]
    if auchan_legal_entity_id:
        auchan_legal_entity_id = auchan_legal_entity_id.replace(" ", "")
        parameters["auchan_legal_entity_id"] = [
            int(v) for v in auchan_legal_entity_id.split(",")
        ]
    if legal_entity_id:
        parameters["legal_entity_id"] = legal_entity_id
    if name:
        parameters["name"] = name
    if amount:
        parameters["amount"] = amount
    elif amount_from and amount_to:
        parameters["amount_from"] = amount_from
        parameters["amount_to"] = amount_to
    if supplier_id:
        parameters["supplier_id"] = supplier_id
    if supplier_code:
        parameters["supplier_code"] = supplier_code
    if doc_group_id:
        parameters["doc_group_id"] = doc_group_id

    logger.info(f"📊 {user.username}: генерація Excel. Параметри: {parameters}")
    items = await service.get_all(
        user=user, params=parameters, sort_by=sort_by, sort_order=sort_order
    )

    if not items:
        logger.warning(f"⚠️ {user.username}: пустий звіт. Параметри: {parameters}")
        raise HTTPException(
            status_code=status.HTTP_204_NO_CONTENT,
            detail=settings.exc_desc.general.not_exist,
        )

    logger.info(f"✅ {user.username}: Excel готовий ({len(items)} записів)")
    return create_excel(items)


@router.get(
    "/report/by_ids",
    response_model=list[DocRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def report(
    request: Request,
    service: Annotated[DocService, Depends(get_doc_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    doc_ids: list[int] = Query(
        None, description="список id документів (напр. [1,2,3])"
    ),
):
    logger.info(f"📊 {user.username}: звіт за списком ID: {doc_ids}")
    items = await service.get_by_ids(doc_ids)

    if not items:
        logger.warning(f"⚠️ {user.username}: док. за ID {doc_ids} не знайдено")
        raise HTTPException(
            status_code=status.HTTP_204_NO_CONTENT,
            detail=settings.exc_desc.general.not_exist,
        )

    df = doc_to_excel(items)

    buffer = BytesIO()
    df.to_excel(buffer, index=False, engine="openpyxl")
    buffer.seek(0)

    logger.info(f"✅ {user.username}: звіт за ID готовий ({len(items)} записів)")
    return create_excel(items)


# @router.get(
#     "/report",
#     response_model=list[DocRead],
#     responses={204: {"description": settings.exc_desc.general.not_exist}},
# )
# @require_groups(["admin", "content_manager"])
# async def get_docs2(
#     request: Request,
#     service: Annotated[DocService, Depends(get_doc_service)],
#     auchan_legal_entity_id: int = Query(..., description="legal_entity_id (напр. 1)"),
#     doc_source_id: int = Query(..., description="doc_source_id (напр. 1)"),
#     date_created_from: str = Query(
#         ..., description="Дата завантаження документа з ... (напр. 01.12.2025)"
#     ),
#     date_created_to: str = Query(
#         ..., description="Дата завантаження документа по ... (напр. 02.12.2025)"
#     ),
# ):
#     parameters = {"status": ["success", "ready", "waiting"]}
#     if date_created_from and date_created_to:
#         parameters["date_created_from"] = datetime.strptime(
#             date_created_from, "%d.%m.%Y"
#         )
#         parameters["date_created_to"] = get_day_end(
#             datetime.strptime(date_created_to, "%d.%m.%Y")
#         )
#     if doc_source_id:
#         parameters["doc_source_id"] = [doc_source_id]
#     if auchan_legal_entity_id:
#         parameters["auchan_legal_entity_id"] = [auchan_legal_entity_id]

#     items = await service.get_all(parameters)
#     df = doc_to_excel(items)

#     buffer = BytesIO()
#     df.to_excel(buffer, index=False, engine="openpyxl")
#     buffer.seek(0)

#     if items:
#         filename = "file.xlsx"
#         return StreamingResponse(
#             buffer,
#             media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
#             headers={"Content-Disposition": f"attachment; filename={filename}"},
#         )

#     raise HTTPException(
#         status_code=status.HTTP_204_NO_CONTENT,
#         detail=settings.exc_desc.general.not_exist,
#     )


@router.post("/comments", response_model=DocCommentRead)
@require_groups([ADMIN, CONT_MANAGERS, MANAGERS])
async def create_doc_comment(
    request: Request,
    comment_in: DocCommentCreate,
    current_user: Annotated[User, Depends(current_user_by_token)],
    service: Annotated[DocCommentService, Depends(get_doc_comment_service)],
):
    logger.info(
        f"💬 {current_user.username}: новий коментар до док. ID {comment_in.doc_id}"
    )
    return await service.create_comment(comment_in, current_user)


@router.get("/comments", response_model=list[DocCommentRead])
@require_groups(
    [ADMIN_USER, ADMIN, MANAGERS, CONT_MANAGERS],
    "Доступ на додавання коментарів заборонено",
)
async def get_doc_comments(
    request: Request,
    doc_id: int,
    service: Annotated[DocCommentService, Depends(get_doc_comment_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"💬 {user.username}: запит коментарів до док. ID {doc_id}")
    result = await service.get_by_id(doc_id)
    if not result:
        logger.warning(f"⚠️ {user.username}: коментарі до док. ID {doc_id} відсутні")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Для документа коментарів поки що немає",
        )
    return result


@router.patch("/comments/{comment_id}", response_model=DocCommentRead)
@require_groups([ADMIN, CONT_MANAGERS, MANAGERS])
async def patch_comment(
    request: Request,
    comment_id: int,
    comment_in: DocCommentUpdate,
    current_user: Annotated[User, Depends(current_user_by_token)],
    service: Annotated[DocCommentService, Depends(get_doc_comment_service)],
):
    logger.info(f"✏️ {current_user.username}: редагування коментаря ID {comment_id}")
    result = await service.update_comment(comment_id, comment_in, current_user)

    if result is None:
        logger.warning(
            f"❓ {current_user.username}: коментар ID {comment_id} не знайдено"
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Коментар не знайдено",
        )
    if result == "forbidden":
        logger.error(
            f"🚫 {current_user.username}: спроба змінити чужий коментар ID {comment_id}"
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Ви не можете редагувати цей коментар",
        )
    return result


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
@require_groups([ADMIN, CONT_MANAGERS, MANAGERS])
async def delete_comment(
    request: Request,
    comment_id: int,
    service: Annotated[DocCommentService, Depends(get_doc_comment_service)],
    current_user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {current_user.username}: видалення коментаря ID {comment_id}")
    result = await service.delete_comment(comment_id, current_user)

    if result is None:
        logger.warning(
            f"❓ {current_user.username}: коментар ID {comment_id} не знайдено"
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Коментар не знайдено",
        )
    if result == "forbidden":
        logger.error(
            f"🚫 {current_user.username}: спроба видалити чужий коментар ID {comment_id}"
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас немає прав для видалення цього коментаря",
        )

    logger.info(
        f"✅ {current_user.username}: коментар ID {comment_id} видалено. Текст: '{result.text[:50]}...'"
    )


@router.get(
    "/doc_groups",
    response_model=list[DocGroupRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups(["admin", "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_doc_groups(
    request: Request,
    service: Annotated[DocGroupService, Depends(get_doc_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит груп документів")
    items = await service.get_all(sort="id")
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} груп документів")
        return items

    logger.warning(f"⚠️ {user.username}: групи документів відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/doc_groups",
    response_model=DocGroupRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_doc_group(
    request: Request,
    data_in: DocGroupCreate,
    service: Annotated[DocGroupService, Depends(get_doc_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення групи документів: {data_in.name}")
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: групу документів створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення групи документів: {e}")
        raise db_exception.create_exp


@router.patch(
    "/doc_groups",
    response_model=DocGroupRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def update_doc_group_partial(
    request: Request,
    data_update: DocGroupUpdate,
    data: Annotated[
        DocGroup,
        Depends(get_doc_group_by_id),
    ],
    service: Annotated[DocGroupService, Depends(get_doc_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"📝 {user.username}: оновлення групи документів ID {data.id}")
    try:
        res = await service.update(model=data, model_update=data_update, partial=True)
        logger.info(f"✅ {user.username}: групу документів ID {data.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка оновлення групи документів ID {data.id}: {e}"
        )
        raise db_exception.update_exp


@router.delete(
    "/doc_groups",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def delete_doc_group(
    request: Request,
    doc_group: Annotated[
        DocGroup,
        Depends(get_doc_group_by_id),
    ],
    doc_group_service: Annotated[DocGroupService, Depends(get_doc_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {user.username}: видалення групи документів ID {doc_group.id}")
    try:
        await doc_group_service.delete(model=doc_group)
        logger.info(f"✅ {user.username}: групу документів ID {doc_group.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення групи документів ID {doc_group.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.post("/upload")
@require_groups([ADMIN, CONT_MANAGERS, MANAGERS])
async def upload_document(
    request: Request,
    doc_service: Annotated[DocService, Depends(get_doc_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    file: UploadFile = File(...),
    metadata: str = Form(
        ...,
        description="JSON string metadata",
        examples=[
            '{"auchan_legal_entity_id": 0, "legal_entity_id": [0], "name": "string", "doc_number": "string", "doc_type_id": 0, "direction": "string (in, out, internal)", "date": "dd.mm.yyyy"}'
        ],
    ),
):
    logger.info(f"{user.username}: завантаження документа {file.filename}")
    if not file:
        return {"message": "No upload file sent"}

    try:
        upload_data = DocumentUploadSchema.model_validate_json(metadata)
    except (json.JSONDecodeError, ValidationError) as e:
        logger.error(f"❌ {user.username}: помилка валідації метаданих: {e}")
        raise HTTPException(status_code=422, detail=f"Invalid JSON data: {e}")
    try:
        new_doc = await doc_service.upload_document(file, upload_data, user.id)
        logger.info(f"✅ {user.username}: документ {file.filename} успішно завантажено")
        return new_doc

    except Exception as e:
        logger.error(f"❌ {user.username}: помилка завантаження {file.filename}: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Помилка при завантаженні документа. {e}",
        )


@router.delete(
    "/{doc_id}",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
async def delete_document(
    request: Request,
    doc_id: int,
    service: Annotated[DocService, Depends(get_doc_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"️ {user.username}: запит на видалення документа ID {doc_id}")

    try:
        await service.delete_document(doc_id=doc_id, current_user=user)

        logger.info(f"✅ {user.username}: документ ID {doc_id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка при видаленні документа ID {doc_id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.post(
    "/doc_group_type_link",
    response_model=DocGroupTypeLinkRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_doc_group_type_link(
    request: Request,
    data_in: DocGroupTypeLinkCreate,
    service: Annotated[
        DocGroupTypeLinkService, Depends(get_doc_group_type_link_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"➕ {user.username}: створення групи документів: doc_type_id {data_in.doc_type_id} doc_group_id {data_in.doc_group_id}"
    )
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: групу документів створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення групи документів: {e}")
        raise db_exception.create_exp


@router.get(
    "/access_doc_groups",
    response_model=list[DocGroupRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups(["admin", "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_doc_groups(
    request: Request,
    service: Annotated[DocGroupService, Depends(get_doc_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит груп документів які доступні користувачу")
    items = await service.get_access_doc_groups(user.id)
    if items:
        logger.info(
            f"✅ {user.username}: отримано {len(items)} груп документів які доступні користувачу"
        )
        return items

    logger.warning(
        f"⚠️ {user.username}: групи документів відсутні які доступні користувачу"
    )
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )
