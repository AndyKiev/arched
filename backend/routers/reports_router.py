import os
from datetime import datetime
from starlette import status
from typing import Annotated

from fastapi import APIRouter, Depends, Request, HTTPException, Query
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
from backend.services.reports import (
    ReportCommentService,
    ReportGroupService,
    ReportNameService,
    ReportCodeService,
    ReportService,
)
from backend.schemas.reports import (
    ReportCommentCreate,
    ReportCommentRead,
    ReportCommentUpdate,
    ReportGroupRead,
    ReportGroupCreate,
    ReportGroupUpdate,
    ReportNameRead,
    ReportNameCreate,
    ReportNameUpdate,
    ReportCodeRead,
    ReportCodeCreate,
    ReportCodeUpdate,
    ReportRequestBody,
    ReportPagination,
    ReportDownloadBody,
    ReportDownloadIds,
)
from backend.models import (
    ReportGroup,
    ReportName,
    ReportCode,
    User,
)
from backend.routers.dependencies import (
    get_report_group_service,
    get_report_group_by_id,
    get_report_name_service,
    get_report_name_by_id,
    get_report_code_service,
    get_report_code_by_id,
    get_report_service,
    get_reports_comment_service,
)
from backend.config.logger import Logger
from backend.utils.base.reports import (
    create_excel,
    send_folders_by_chunks,
    download_reports,
)

logger = Logger(__name__).get_logger()
router = APIRouter(prefix=settings.api_prefix.reports, tags=["Reports"])


@router.get(
    "/report_groups",
    response_model=list[ReportGroupRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_report_groups(
    request: Request,
    service: Annotated[ReportGroupService, Depends(get_report_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит груп звітів")
    items = await service.get_all()
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} груп звітів")
        return items

    logger.warning(f"⚠️ {user.username}: групи звітів відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/report_groups",
    response_model=ReportGroupRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_report_group(
    request: Request,
    data_in: ReportGroupCreate,
    service: Annotated[ReportGroupService, Depends(get_report_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення групи звітів: {data_in.name}")
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: групу звітів створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення групи звітів: {e}")
        raise db_exception.create_exp


@router.patch(
    "/report_groups",
    response_model=ReportGroupRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN])
async def update_report_group_partial(
    request: Request,
    data_update: ReportGroupUpdate,
    data: Annotated[
        ReportGroup,
        Depends(get_report_group_by_id),
    ],
    service: Annotated[ReportGroupService, Depends(get_report_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"📝 {user.username}: оновлення групи звітів ID {data.id}")
    try:
        res = await service.update(model=data, model_update=data_update, partial=True)
        logger.info(f"✅ {user.username}: групу звітів ID {data.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка оновлення групи звітів ID {data.id}: {e}"
        )
        raise db_exception.update_exp


@router.delete(
    "/report_groups",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN])
async def delete_report_group(
    request: Request,
    report_group: Annotated[
        ReportGroup,
        Depends(get_report_group_by_id),
    ],
    report_group_service: Annotated[
        ReportGroupService, Depends(get_report_group_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {user.username}: видалення групи звітів ID {report_group.id}")
    try:
        await report_group_service.delete(model=report_group)
        logger.info(f"✅ {user.username}: групу звітів ID {report_group.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення групи звітів ID {report_group.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.get(
    "/report_names",
    response_model=list[ReportNameRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_report_names(
    request: Request,
    service: Annotated[ReportNameService, Depends(get_report_name_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    report_group_id: int = Query(None, description="report_group_id"),
):
    logger.info(f"🔎 {user.username}: запит назв звітів (group_id: {report_group_id})")
    if report_group_id:
        items = await service.get_all(
            params={"report_group_id": report_group_id}, sort="name"
        )
    else:
        items = await service.get_all(sort="name")

    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} назв звітів")
        return items

    logger.warning(f"⚠️ {user.username}: назви звітів не знайдено")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/report_names",
    response_model=ReportNameRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_report_name(
    request: Request,
    data_in: ReportNameCreate,
    service: Annotated[ReportNameService, Depends(get_report_name_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення назви звіту: {data_in.name}")
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: назву звіту створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення назви звіту: {e}")
        raise db_exception.create_exp


@router.patch(
    "/report_names",
    response_model=ReportNameRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN])
async def update_report_name_partial(
    request: Request,
    data_update: ReportNameUpdate,
    data: Annotated[
        ReportName,
        Depends(get_report_name_by_id),
    ],
    service: Annotated[ReportNameService, Depends(get_report_name_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"📝 {user.username}: оновлення назви звіту ID {data.id}")
    try:
        res = await service.update(model=data, model_update=data_update, partial=True)
        logger.info(f"✅ {user.username}: назву звіту ID {data.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка оновлення назви звіту ID {data.id}: {e}"
        )
        raise db_exception.update_exp


@router.delete(
    "/report_names",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def delete_report_name(
    request: Request,
    report_name: Annotated[
        ReportName,
        Depends(get_report_name_by_id),
    ],
    report_name_service: Annotated[ReportNameService, Depends(get_report_name_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {user.username}: видалення назви звіту ID {report_name.id}")
    try:
        await report_name_service.delete(model=report_name)
        logger.info(f"✅ {user.username}: назву звіту ID {report_name.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення назви звіту ID {report_name.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.get(
    "/report_codes",
    response_model=list[ReportCodeRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_report_codes(
    request: Request,
    service: Annotated[ReportCodeService, Depends(get_report_code_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    report_name_ids: list[int] = Query(None, description="list[report_name_id]"),
):
    logger.info(f"🔎 {user.username}: запит кодів звітів (name_ids: {report_name_ids})")
    if report_name_ids:
        items = await service.get_all(
            params={"report_name_ids": report_name_ids}, sort="code"
        )
    else:
        items = await service.get_all(sort="code")
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} кодів звітів")
        return items

    logger.warning(f"⚠️ {user.username}: коди звітів не знайдено")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/report_codes",
    response_model=ReportCodeRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_report_code(
    request: Request,
    data_in: ReportCodeCreate,
    service: Annotated[ReportCodeService, Depends(get_report_code_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення коду звіту: {data_in.code}")
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: код звіту створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення коду звіту: {e}")
        raise db_exception.create_exp


@router.patch(
    "/report_codes",
    response_model=ReportCodeRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN])
async def update_report_code_partial(
    request: Request,
    data_update: ReportCodeUpdate,
    data: Annotated[
        ReportCode,
        Depends(get_report_code_by_id),
    ],
    service: Annotated[ReportCodeService, Depends(get_report_code_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"📝 {user.username}: оновлення коду звіту ID {data.id}")
    try:
        res = await service.update(model=data, model_update=data_update, partial=True)
        logger.info(f"✅ {user.username}: код звіту ID {data.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка оновлення коду звіту ID {data.id}: {e}"
        )
        raise db_exception.update_exp


@router.delete(
    "/report_codes",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def delete_report_code(
    request: Request,
    report_code: Annotated[
        ReportCode,
        Depends(get_report_code_by_id),
    ],
    report_code_service: Annotated[ReportCodeService, Depends(get_report_code_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {user.username}: видалення коду звіту ID {report_code.id}")
    try:
        await report_code_service.delete(model=report_code)
        logger.info(f"✅ {user.username}: код звіту ID {report_code.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення коду звіту ID {report_code.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.post(
    "",
    response_model=ReportPagination,
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def get_reports(
    request: Request,
    data_in: ReportRequestBody,
    service: Annotated[ReportService, Depends(get_report_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    page = data_in.pagination.page
    size = data_in.pagination.size
    offset = (page - 1) * size

    parameters = {
        "page": page,
        "size": size,
        "offset": offset,
        "doc_source_id": data_in.doc_source_id,
        "company_id": data_in.company_id,
        "sorting": data_in.sorting,
        "user_id": user.id,
        "access": True,
    }

    if data_in.company_id:
        parameters["company_id"] = data_in.company_id
    if data_in.report_code_id:
        parameters["report_code_id"] = data_in.report_code_id
    if data_in.report_name_id:
        parameters["report_name_id"] = data_in.report_name_id
    if data_in.report_group_id:
        parameters["report_group_id"] = data_in.report_group_id
    if data_in.period_type:
        parameters["period_type"] = data_in.period_type
    if data_in.period_date:
        parameters["period_date"] = [p.model_dump() for p in data_in.period_date]

    # якщо фронтенд не передає дані з груп доступу, тоді ми віддаємо дані які доступні користувачу
    if (
        "report_code_id" in parameters
        or "report_name_id" in parameters
        or "report_group_id" in parameters
        or "period_type" in parameters
        or "period_date" in parameters
    ):
        parameters["access"] = False

    logger.info(f"🔎 {user.username}: запит списку звітів (page: {page}, size: {size})")
    data = await service.get_all(parameters)

    if data["items"]:
        logger.info(f"✅ {user.username}: знайдено {data['total']} звітів")
        return {
            "total": data["total"],
            "page": page,
            "size": size,
            "total_pages": data["total_pages"],
            "items": data["items"],
        }

    logger.warning(f"⚠️ {user.username}: звіти за вказаними параметрами не знайдено")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/report_download/all",
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def get_reports_download(
    request: Request,
    data_in: ReportDownloadBody,
    service: Annotated[ReportService, Depends(get_report_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    parameters = {
        "doc_source_id": data_in.doc_source_id,
        "company_id": data_in.company_id,
        "user_id": user.id,
    }

    if data_in.report_code_id:
        parameters["report_code_id"] = data_in.report_code_id
    if data_in.report_name_id:
        parameters["report_name_id"] = data_in.report_name_id
    if data_in.period_type:
        parameters["period_type"] = data_in.period_type
    if data_in.period_date:
        parameters["period_date"] = [p.model_dump() for p in data_in.period_date]
    if data_in.report_group_id:
        parameters["report_group_id"] = data_in.report_group_id

    logger.info(f"📥 {user.username}: завантаження Excel звіту")
    data = await service.get_all(parameters)

    if data["items"]:
        logger.info(
            f"✅ {user.username}: Excel сформовано ({len(data['items'])} рядків)"
        )
        return create_excel(data["items"])

    logger.warning(f"⚠️ {user.username}: немає даних для завантаження")


@router.post(
    "/report_download/ids",
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def get_reports_download_by_id(
    request: Request,
    data_in: ReportDownloadIds,
    service: Annotated[ReportService, Depends(get_report_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    parameters = {
        "ids": data_in.ids,
        "user_id": user.id,
    }

    logger.info(f"📥 {user.username}: завантаження Excel звіту")
    data = await service.get_all(parameters)

    if data["items"]:
        logger.info(
            f"✅ {user.username}: Excel сформовано ({len(data['items'])} рядків)"
        )
        return create_excel(data["items"])

    logger.warning(f"⚠️ {user.username}: немає даних для завантаження")


@router.post("/comments", response_model=ReportCommentRead)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def create_report_comment(
    request: Request,
    comment_in: ReportCommentCreate,
    current_user: Annotated[User, Depends(current_user_by_token)],
    service: Annotated[ReportCommentService, Depends(get_reports_comment_service)],
):
    logger.info(
        f"💬 {current_user.username}: новий коментар до звіту ID {comment_in.report_id}"
    )
    return await service.create_comment(comment_in, current_user)


@router.get("/comments", response_model=list[ReportCommentRead])
@require_groups(
    [ADMIN_USER, ADMIN, MANAGERS, CONT_MANAGERS],
    "Доступ на додавання коментарів заборонено",
)
async def get_report_comments(
    request: Request,
    report_id: int,
    service: Annotated[ReportCommentService, Depends(get_reports_comment_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит коментарів до звіту ID {report_id}")
    result = await service.get_by_id(report_id)
    if not result:
        logger.warning(f"⚠️ {user.username}: коментарів до звіту ID {report_id} немає")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Для звіту коментарів поки що немає",
        )
    return result


@router.patch("/comments/{comment_id}", response_model=ReportCommentRead)
@require_groups([ADMIN, CONT_MANAGERS, MANAGERS])
async def patch_report_comment(
    request: Request,
    comment_id: int,
    comment_in: ReportCommentUpdate,
    current_user: Annotated[User, Depends(current_user_by_token)],
    service: Annotated[ReportCommentService, Depends(get_reports_comment_service)],
):
    logger.info(f"📝 {current_user.username}: оновлення коментаря ID {comment_id}")
    result = await service.update_comment(comment_id, comment_in, current_user)

    if result is None:
        logger.warning(
            f"⚠️ {current_user.username}: коментар ID {comment_id} не знайдено"
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Коментар не знайдено",
        )
    if result == "forbidden":
        logger.warning(
            f"🚫 {current_user.username}: спроба редагувати коментар ID {comment_id}"
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Ви не можете редагувати цей коментар",
        )
    return result


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
@require_groups([ADMIN, CONT_MANAGERS, MANAGERS])
async def delete_report_comment(
    request: Request,
    comment_id: int,
    service: Annotated[ReportCommentService, Depends(get_reports_comment_service)],
    current_user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {current_user.username}: видалення коментаря ID {comment_id}")
    result = await service.delete_comment(comment_id, current_user)

    if result is None:
        logger.warning(
            f"⚠️ {current_user.username}: коментар ID {comment_id} не знайдено"
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Коментар не знайдено",
        )
    if result == "forbidden":
        logger.warning(
            f"🚫 {current_user.username}: спроба видалити коментар ID {comment_id}"
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="У вас немає прав для видалення цього коментаря",
        )

    logger.info(
        f"✅ {current_user.username}: видалено коментар ID {comment_id}. Текст: '{result.text[:50]}...'"
    )


@router.get(
    "/download",
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
@require_groups([ADMIN_USER, ADMIN, SPECIALISTS, MANAGERS, CONT_MANAGERS])
async def download(
    request: Request,
    service: Annotated[ReportNameService, Depends(get_report_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    report_ids: list[int] = Query(..., description="report_ids"),
):
    logger.info(f"🔎 {user.username}: запит скачати звіті по ID ({report_ids})")
    item = await service.get_all(
        {"ids": report_ids, "user_id": user.id, "status": "success"}
    )

    if not item.get("items"):
        logger.warning(f"⚠️ {user.username}: звіт не знайдено")
        raise HTTPException(
            status_code=status.HTTP_204_NO_CONTENT,
            detail=settings.exc_desc.general.not_exist,
        )

    logger.info(f"✅ {user.username}: звіт(и) знайдено, формуємо zip файл(и)")
    FILES_DIR = settings.file_storage.path

    if len(item["items"]) == 1:

        data = item["items"][0]

        folder = data.file_path.replace("doc_num", data.number)
        full_path_folder = os.path.join(FILES_DIR, folder)

        time_ = datetime.now().strftime("%Y%m%d_%H%M%S")
        name = f"report_{time_}.zip"
        logger.info(f"✅ {user.username}: звіт сформовано: {name}")
        return download_reports(name, [name, full_path_folder])

    else:

        folders = []
        for item in item["items"]:

            folder_name = item.name
            folder = item.file_path.replace("doc_num", item.number)
            full_path_folder = os.path.join(FILES_DIR, folder)

            folders.append([folder_name[:30], full_path_folder])

        send_folders_by_chunks(
            folders=folders,
            smtp_host=settings.email.host,
            login=settings.email.login,
            password=settings.email.password,
            sender_email=settings.email.sender,
            receiver_email=user.email,
        )

        return {"detail": "Звіти буде надіслано на вашу електронну пошту"}


@router.get(
    "/access_report_groups",
    response_model=list[ReportGroupRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_access_report_groups(
    request: Request,
    service: Annotated[ReportGroupService, Depends(get_report_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит груп звітів які доступні користувачу")
    items = await service.get_access_report_groups(user.id)
    if items:
        logger.info(
            f"✅ {user.username}: отримано {len(items)} груп звітів які доступні користувачу"
        )
        return items

    logger.warning(
        f"⚠️ {user.username}: групи звітів відсутні які доступні користувачу"
    )
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )
