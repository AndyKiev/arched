from starlette import status
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, Response, HTTPException
from sqlalchemy.exc import IntegrityError

from backend.auth.dependencies import (
    current_user_by_token,
    require_groups,
    validate_auth_user,
)
from backend.auth.strategies import decode_jwt, encode_jwt
from backend.config import (
    settings,
    db_exception,
    ADMIN_USER,
    ADMIN,
    CONT_MANAGERS,
    MANAGERS,
    SPECIALISTS,
)
from backend.config.logger import Logger
from backend.models import User, AccessGroup, UserAccessGroup
from backend.models.access import ReportAccessGroup, DocAccessGroup
from backend.models.users import UserLegalEntity
from backend.routers.dependencies import (
    get_access_level_service,
    get_access_level_ui_module_service,
    get_access_level_ui_page_service,
    get_legal_entity_service,
    get_ui_module_service,
    get_ui_operation_service,
    get_ui_page_service,
    get_ui_permission_service,
    get_user_legal_entity_by_id,
    get_user_legal_entity_service,
    get_user_service,
    get_access_group_service,
    get_access_group_by_id,
    get_user_access_group_by_id,
    get_user_access_group_service,
    get_report_access_group_service,
    get_report_access_group_by_id,
    get_doc_access_group_service,
    get_doc_access_group_by_id,
)
from backend.schemas.accesses import (
    AccessGroupRead,
    AccessGroupCreate,
    AccessGroupUpdate,
    UserAccessGroupCreate,
    ReportAccessGroupCreate,
    ReportAccessGroupRead,
    UserAccessGroupRead,
    DocAccessGroupRead,
    DocAccessGroupCreate,
)
from backend.schemas.rosters import LegalEntityRead
from backend.schemas.users import (
    AccessLevelCreate,
    AccessLevelRead,
    AccessLevelUiModuleCreate,
    AccessLevelUiModuleRead,
    AccessLevelUiPageCreate,
    AccessLevelUiPageRead,
    AccessLevelUpdate,
    UIPermissions,
    UiModuleCreate,
    UiModuleRead,
    UiOperationCreate,
    UiOperationRead,
    UiPageCreate,
    UiPageRead,
    UserLegalEntityCreate,
    UserLegalEntityRead,
    UserLegalEntityUpdate,
    UserRead,
    UserCreate,
    UserUpdate,
)
from backend.services.rosters import LegalEntityService
from backend.services.users import (
    AccessLevelService,
    AccessLevelUiModuleService,
    AccessLevelUiPageService,
    UiModuleService,
    UiOprerationService,
    UiPageService,
    UiPermissionService,
    UserLegalEntityService,
    UserService,
    AccessGroupService,
    UserAccessGroupService,
    ReportAccessGroupService,
    DocAccessGroupService,
)

logger = Logger(__name__).get_logger()
router = APIRouter(
    prefix=settings.api_prefix.auth,
    tags=["Auth"],
)


@router.post(
    "/login",
    response_model=UserRead,
)
async def login(
    response: Response,
    service: Annotated[UserService, Depends(get_user_service)],
    user: dict = Depends(validate_auth_user),
) -> UserRead:

    jwt_payload = user
    token = encode_jwt(jwt_payload)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        max_age=settings.auth_jwt.max_cookies_age,
        samesite="lax",
    )
    logger.info(
        f"✅ Користувач залогінився {jwt_payload['username']} група {jwt_payload['group']}"
    )

    token_data = decode_jwt(token)
    item = await service.get_all(params={"id": token_data["id"]})
    if item:
        logger.info(f"✅ {token_data['username']}: дані отримано")
        return item[0]

    logger.warning(f"⚠️ {token_data['username']}: користувач відсутній")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.get(
    "/user",
    response_model=list[UserRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_users(
    request: Request,
    service: Annotated[UserService, Depends(get_user_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит списку користувачів")
    items = await service.get_all(sort="username")
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} користувачів")
        return items

    logger.warning(f"⚠️ {user.username}: користувачі відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.get(
    "/user/{user_id}",
    response_model=UserRead,
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_user_by_id(
    request: Request,
    user_id: int,
    service: Annotated[UserService, Depends(get_user_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит даних по користувачу {user_id}")
    item = await service.get_all(params={"id": user_id})
    if item:
        logger.info(f"✅ {user.username}: дані отримано")
        return item[0]

    logger.warning(f"⚠️ {user.username}: користувач відсутній")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/user",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_user(
    request: Request,
    data_in: UserCreate,
    service: Annotated[UserService, Depends(get_user_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"➕ {user.username}: створення нового користувача: {data_in.full_name}"
    )
    try:
        data_in.username = data_in.username.upper()
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: користувача створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення користувача: {e}")
        raise db_exception.create_exp


@router.patch(
    "/user",
    response_model=UserRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN])
async def update_user_partial(
    request: Request,
    data_update: UserUpdate,
    data: Annotated[
        User,
        Depends(get_user_by_id),
    ],
    service: Annotated[UserService, Depends(get_user_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"📝 {user.username}: оновлення користувача ID {data.id} нові дані {data_update}"
    )
    try:
        res = await service.update(model=data, model_update=data_update, partial=True)
        logger.info(f"✅ {user.username}: користувача ID {data.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка оновлення користувача ID {data.id}: {e}"
        )
        raise db_exception.update_exp


@router.post(
    "/logout",
    responses={401: {"description": settings.exc_desc.client.not_unauthorized}},
)
async def logout_user(
    response: Response,
    user: Annotated[UserRead, None] = Depends(current_user_by_token),
) -> None:
    logger.info(f"✅ Користувач розлогінився: {user.username}")
    response.delete_cookie(key="access_token")


@router.get(
    "/user_by_token",
    response_model=UserRead,
    responses={401: {"description": settings.exc_desc.client.not_unauthorized}},
)
async def get_user_by_token(
    response: Response,
    user: Annotated[UserRead, None] = Depends(current_user_by_token),
):
    logger.info(f"✅ Перевірка токена: {user.username}")
    return user


@router.get(
    "/access_group",
    response_model=list[AccessGroupRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_access_groups(
    request: Request,
    service: Annotated[AccessGroupService, Depends(get_access_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит груп доступу")
    items = await service.get_all(sort="name")
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} груп доступу")
        return items

    logger.warning(f"⚠️ {user.username}: групи доступу відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/access_group",
    response_model=AccessGroupRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_access_group(
    request: Request,
    data_in: AccessGroupCreate,
    service: Annotated[AccessGroupService, Depends(get_access_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення групи доступу: {data_in.name}")
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: групу доступу створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення групи доступу: {e}")
        raise db_exception.create_exp


@router.patch(
    "/access_group",
    response_model=AccessGroupRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN])
async def update_access_group_partial(
    request: Request,
    data_update: AccessGroupUpdate,
    data: Annotated[
        AccessGroup,
        Depends(get_access_group_by_id),
    ],
    service: Annotated[AccessGroupService, Depends(get_access_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"📝 {user.username}: оновлення групи доступу ID {data.id}")
    try:
        res = await service.update(model=data, model_update=data_update, partial=True)
        logger.info(f"✅ {user.username}: групу доступу ID {data.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка оновлення групи доступу ID {data.id}: {e}"
        )
        raise db_exception.update_exp


@router.delete(
    "/access_group",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN])
async def delete_access_group(
    request: Request,
    access_group: Annotated[
        AccessGroup,
        Depends(get_access_group_by_id),
    ],
    access_group_service: Annotated[
        AccessGroupService, Depends(get_access_group_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {user.username}: видалення групи ID {access_group.id}")
    try:
        await access_group_service.delete(model=access_group)
        logger.info(f"✅ {user.username}: групу ID {access_group.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення групи ID {access_group.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.get(
    "/user_access_group",
    response_model=list[UserAccessGroupRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_user_access_groups(
    request: Request,
    service: Annotated[UserAccessGroupService, Depends(get_user_access_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит груп")
    items = await service.get_all()
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} груп")
        return items

    logger.warning(f"⚠️ {user.username}: групи відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/user_access_group",
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_user_access_group(
    request: Request,
    data_in: UserAccessGroupCreate,
    service: Annotated[UserService, Depends(get_user_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: додати групу")
    try:
        result = await service.add_group_to_user(data_in)
        logger.info(f"✅ {user.username}: групу додано ID {result.id}")
        return {"details": "Групу додано"}
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка додавання групи: {e}")
        raise db_exception.create_exp


@router.delete(
    "/user_access_group",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN])
async def delete_user_access_group(
    request: Request,
    user_access_group: Annotated[
        UserAccessGroup,
        Depends(get_user_access_group_by_id),
    ],
    user_access_group_service: Annotated[
        UserAccessGroupService, Depends(get_user_access_group_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):

    username = user.username
    id_ = user_access_group.id
    group_username = user_access_group.user.username
    access_group = user_access_group.access_group.name

    logger.info(
        f"🗑️ {username}: видалення користувачу доступу ID {id_} USER {group_username} ACCESS GROUP ID {access_group}"
    )
    try:
        await user_access_group_service.delete(model=user_access_group)
        logger.info(f"✅ {user.username}: доступ ID {user_access_group.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення доступу ID {user_access_group.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.get(
    "/report_access_group",
    response_model=list[ReportAccessGroupRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_report_access_groups(
    request: Request,
    service: Annotated[
        ReportAccessGroupService, Depends(get_report_access_group_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит груп")
    items = await service.get_all()
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} груп")
        return items

    logger.warning(f"⚠️ {user.username}: групи відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/report_access_group",
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_report_access_group(
    request: Request,
    data_in: ReportAccessGroupCreate,
    service: Annotated[
        ReportAccessGroupService, Depends(get_report_access_group_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: додати групу")
    try:
        result = await service.add_access(data_in)

        if result is None:
            logger.error(f"❌ {user.username}: помилка додавання групи")
            raise db_exception.create_exp

        logger.info(f"✅ {user.username}: групу додано ID {result.id}")
        return {"details": "Групу додано"}
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка додавання групи: {e}")
        raise db_exception.create_exp


@router.delete(
    "/report_access_group",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN])
async def delete_report_access_group(
    request: Request,
    report_access_group: Annotated[
        ReportAccessGroup,
        Depends(get_report_access_group_by_id),
    ],
    report_access_group_service: Annotated[
        ReportAccessGroupService, Depends(get_report_access_group_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):

    username = user.username
    id_ = report_access_group.id
    rgi = report_access_group.report_group_id
    agi = report_access_group.access_group_id

    logger.info(
        f"🗑️ {username}: видалення групи ID {id_} report_group_id {rgi} access_group_id {agi}"
    )
    try:
        await report_access_group_service.delete(model=report_access_group)
        logger.info(f"✅ {user.username}: доступ ID {report_access_group.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення доступу ID {report_access_group.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


# TODO rewrite log comments
@router.get(
    "/doc_access_group",
    response_model=list[DocAccessGroupRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_doc_access_groups(
    request: Request,
    service: Annotated[DocAccessGroupService, Depends(get_doc_access_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит груп")
    items = await service.get_all()
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} груп")
        return items

    logger.warning(f"⚠️ {user.username}: групи відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/doc_access_group",
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_doc_access_group(
    request: Request,
    data_in: DocAccessGroupCreate,
    service: Annotated[DocAccessGroupService, Depends(get_doc_access_group_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: додати групу")
    try:
        result = await service.add_access(data_in)

        if result is None:
            logger.error(f"❌ {user.username}: помилка додавання")
            raise db_exception.create_exp

        logger.info(f"✅ {user.username}: групу додано ID {result.id}")
        return {"details": "Групу додано"}
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка додавання: {e}")
        raise db_exception.create_exp


@router.delete(
    "/doc_access_group",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN])
async def delete_doc_access_group(
    request: Request,
    doc_access_group: Annotated[
        DocAccessGroup,
        Depends(get_doc_access_group_by_id),
    ],
    doc_access_group_service: Annotated[
        DocAccessGroupService, Depends(get_doc_access_group_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):

    username = user.username
    id_ = doc_access_group.id
    dgi = doc_access_group.doc_group_id
    agi = doc_access_group.access_group_id

    logger.info(
        f"🗑️ {username}: видалення ID {id_} doc_group_id {dgi} access_group_id {agi}"
    )
    try:
        await doc_access_group_service.delete(model=doc_access_group)
        logger.info(f"✅ {user.username}: доступ ID {doc_access_group.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення ID {doc_access_group.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.get(
    "/user_legal_entity",
    response_model=list[LegalEntityRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_user_legal_entities(
    request: Request,
    service: Annotated[LegalEntityService, Depends(get_legal_entity_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    reg_number: str = Query(None, description="Список: 1,2,3"),
    name: str = Query(None, description="Введіть назву"),
    is_auchan: bool = Query(None, description="true/false"),
):
    parameters = {"user_id": user.id}

    if reg_number:
        reg_number = reg_number.replace(" ", "")
        parameters["reg_number"] = [v for v in reg_number.split(",")]
    if name:
        parameters["name"] = name
    if is_auchan:
        parameters["is_auchan"] = is_auchan

    logger.info(f"🔎 {user.username}: запит юр. осіб. Параметри: {parameters}")
    items = await service.get_all(parameters)
    if items:
        logger.info(f"✅ {user.username}: знайдено {len(items)} юр. осіб")
        return items

    logger.warning(f"⚠️ {user.username}: юр. осіб не знайдено. Параметри: {parameters}")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


# @router.get(
#     "/user_legal_entities",
#     response_model=list[UserLegalEntityRead],
#     responses={204: {"description": settings.exc_desc.general.not_exist}},
# )
# async def get_user_legal_entities(
#     request: Request,
#     service: Annotated[UserLegalEntityService, Depends(get_user_legal_entity_service)],
#     user: Annotated[User, Depends(current_user_by_token)],
# ):
#     logger.info(f"🔍 {user.username}: запит зв'язків користувачів та юр. осіб")
#     items = await service.get_all({"user_id": user.id})
#     if items:
#         logger.info(f"✅ {user.username}: отримано {len(items)} зв'язків юр. осіб")
#         return items

#     logger.warning(f"⚠️ {user.username}: зв'язки юр. осіб відсутні")
#     raise HTTPException(
#         status_code=status.HTTP_204_NO_CONTENT,
#         detail=settings.exc_desc.general.not_exist,
#     )


@router.post(
    "/user_legal_entities",
    response_model=UserLegalEntityRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_user_legal_entity(
    request: Request,
    data_in: UserLegalEntityCreate,
    service: Annotated[UserLegalEntityService, Depends(get_user_legal_entity_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"➕ {user.username}: додавання доступу користувачу ID {data_in.user_id} до юр. особи ID {data_in.legal_entity_id}"
    )
    try:
        res = await service.add_access(data_in)
        logger.info(f"✅ {user.username}: доступ до юр. особи створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка додавання доступу до юр. особи: {e}")
        raise db_exception.create_exp


@router.patch(
    "/user_legal_entities",
    response_model=UserLegalEntityRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN])
async def update_user_legal_entity(
    request: Request,
    data_update: UserLegalEntityUpdate,
    data: Annotated[
        UserLegalEntity,
        Depends(get_user_legal_entity_by_id),
    ],
    service: Annotated[UserLegalEntityService, Depends(get_user_legal_entity_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"📝 {user.username}: оновлення зв'язку юр. особи ID {data.id} на нові дані {data_update}"
    )
    try:
        res = await service.update_access(id_=data.id, data=data_update)
        logger.info(f"✅ {user.username}: зв'язок юр. особи ID {data.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка оновлення зв'язку юр. особи ID {data.id}: {e}"
        )
        raise db_exception.update_exp


@router.delete(
    "/user_legal_entities",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN])
async def delete_user_legal_entity(
    request: Request,
    user_legal_entity: Annotated[
        UserLegalEntity,
        Depends(get_user_legal_entity_by_id),
    ],
    service: Annotated[UserLegalEntityService, Depends(get_user_legal_entity_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"🗑️ {user.username}: видалення зв'язку користувача та юр. особи ID {user_legal_entity.id}"
    )
    try:
        await service.delete(model=user_legal_entity)
        logger.info(f"✅ {user.username}: доступ ID {user_legal_entity.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення доступу ID {user_legal_entity.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.get(
    "/ui-permissions",
    response_model=UIPermissions,
    responses={401: {"description": settings.exc_desc.client.not_unauthorized}},
)
async def get_my_ui_permissions(
    request: Request,
    user: Annotated[User, Depends(current_user_by_token)],
    ui_permission_service: Annotated[
        UiPermissionService, Depends(get_ui_permission_service)
    ],
):
    logger.info(f"🔎 {user.username}: запит UI прав (UI Permissions)")

    try:
        permissions = await ui_permission_service.get_permissions_for_user(user.id)
        logger.info(f"✅ {user.username}: UI права успішно отримано")
        return permissions
    except Exception as e:
        logger.error(f"❌ {user.username}: помилка формування UI прав: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Помилка при формуванні прав доступу",
        )


@router.get(
    "/access_level",
    response_model=list[AccessLevelRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
async def get_access_levels(
    request: Request,
    service: Annotated[AccessLevelService, Depends(get_access_level_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит рівнів доступу")
    items = await service.get_all(sort="id")
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} рівнів доступу")
        return items

    logger.warning(f"⚠️ {user.username}: рівні доступу відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/access_level",
    response_model=AccessLevelRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN])
async def create_access_level(
    request: Request,
    data_in: AccessLevelCreate,
    service: Annotated[AccessLevelService, Depends(get_access_level_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення рівня доступу: {data_in.name}")

    existing = await service.get_all(params={"name": data_in.name})
    if existing:
        logger.warning(f"⚠️ {user.username}: Рівень доступу '{data_in.name}' вже існує")
        raise db_exception.exist_exp

    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: рівень доступу створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення рівня доступу: {e}")
        raise db_exception.create_exp


@router.get("/ui-permissions", response_model=UIPermissions)
async def get_my_ui_permissions(
    request: Request,
    user: Annotated[User, Depends(current_user_by_token)],
    ui_permission_service: Annotated[
        UiPermissionService, Depends(get_ui_permission_service)
    ],
):
    logger.info(f" {user.username}: запит UI прав (UI Permissions)")
    try:
        permissions = await ui_permission_service.get_permissions_for_user(user.id)
        logger.info(f"✅ {user.username}: UI права успішно отримано")
        return permissions
    except Exception as e:
        logger.error(f"❌ {user.username}: помилка формування UI прав: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Помилка при формуванні прав доступу",
        )


@router.get("/access_level", response_model=list[AccessLevelRead])
async def get_access_levels(
    request: Request,
    service: Annotated[AccessLevelService, Depends(get_access_level_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f" {user.username}: запит рівнів доступу")
    items = await service.get_all(sort="id")
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} рівнів доступу")
        return items
    logger.warning(f"⚠️ {user.username}: рівні доступу відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/access_level", response_model=AccessLevelRead, status_code=status.HTTP_201_CREATED
)
@require_groups([ADMIN])
async def create_access_level(
    request: Request,
    data_in: AccessLevelCreate,
    service: Annotated[AccessLevelService, Depends(get_access_level_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення рівня доступу: {data_in.name}")
    existing = await service.get_all(params={"name": data_in.name})
    if existing:
        logger.warning(f"⚠️ {user.username}: Рівень доступу '{data_in.name}' вже існує")
        raise db_exception.exist_exp
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: рівень доступу створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення рівня доступу: {e}")
        raise db_exception.create_exp


@router.patch("/access_level/{access_level_id}", response_model=AccessLevelRead)
@require_groups([ADMIN])
async def update_access_level(
    request: Request,
    access_level_id: int,
    data_update: AccessLevelUpdate,
    service: Annotated[AccessLevelService, Depends(get_access_level_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f" {user.username}: оновлення рівня доступу ID {access_level_id}")
    item = await service.get_single(id=access_level_id)
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    if data_update.name and data_update.name != item.name:
        existing = await service.get_all(params={"name": data_update.name})
        if existing:
            logger.warning(
                f"⚠️ {user.username}: Рівень доступу '{data_update.name}' вже існує"
            )
            raise db_exception.exist_exp
    try:
        res = await service.update(model=item, model_update=data_update, partial=True)
        logger.info(f"✅ {user.username}: рівень доступу ID {access_level_id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка оновлення рівня доступу ID {access_level_id}: {e}"
        )
        raise db_exception.update_exp


@router.delete("/access_level/{access_level_id}")
@require_groups([ADMIN])
async def delete_access_level(
    request: Request,
    access_level_id: int,
    service: Annotated[AccessLevelService, Depends(get_access_level_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"️ {user.username}: видалення рівня доступу ID {access_level_id}")
    item = await service.get_single(id=access_level_id)
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    try:
        await service.delete(model=item)
        logger.info(f"✅ {user.username}: рівень доступу ID {access_level_id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK, detail=settings.exc_desc.general.delete
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення рівня доступу ID {access_level_id}: {e}"
        )
        raise HTTPException(status_code=400, detail="Неможливо видалити дані")


@router.get("/ui_module", response_model=list[UiModuleRead])
async def get_ui_modules(
    request: Request,
    service: Annotated[UiModuleService, Depends(get_ui_module_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f" {user.username}: запит UI модулів")
    items = await service.get_all(sort="id")
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} UI модулів")
        return items
    logger.warning(f"⚠️ {user.username}: UI модулі відсутні")
    raise HTTPException(status_code=204, detail=settings.exc_desc.general.not_exist)


@router.post(
    "/ui_module", response_model=UiModuleRead, status_code=status.HTTP_201_CREATED
)
@require_groups([ADMIN])
async def create_ui_module(
    request: Request,
    data_in: UiModuleCreate,
    service: Annotated[UiModuleService, Depends(get_ui_module_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення UI модуля: {data_in.name}")
    existing = await service.get_all(params={"name": data_in.name})
    if existing:
        logger.warning(f"⚠️ {user.username}: UI модуль '{data_in.name}' вже існує")
        raise db_exception.exist_exp
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: UI модуль створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення UI модуля: {e}")
        raise db_exception.create_exp


@router.delete("/ui_module/{ui_module_id}")
@require_groups([ADMIN])
async def delete_ui_module(
    request: Request,
    ui_module_id: int,
    service: Annotated[UiModuleService, Depends(get_ui_module_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"️ {user.username}: видалення UI модуля ID {ui_module_id}")
    item = await service.get_single(id=ui_module_id)
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    try:
        await service.delete(model=item)
        logger.info(f"✅ {user.username}: UI модуль ID {ui_module_id} видалено")
        raise HTTPException(status_code=200, detail=settings.exc_desc.general.delete)
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка видалення UI модуля: {e}")
        raise HTTPException(status_code=400, detail="Неможливо видалити дані")


@router.get("/ui_page", response_model=list[UiPageRead])
async def get_ui_pages(
    request: Request,
    service: Annotated[UiPageService, Depends(get_ui_page_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    module_id: int = Query(None, description="Фільтр по ID модуля"),
):
    logger.info(f" {user.username}: запит UI сторінок")
    filters = {"module_id": module_id} if module_id else None
    items = await service.get_all(params=filters, sort="id")
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} UI сторінок")
        return items
    logger.warning(f"⚠️ {user.username}: UI сторінки відсутні")
    raise HTTPException(status_code=204, detail=settings.exc_desc.general.not_exist)


@router.post("/ui_page", response_model=UiPageRead, status_code=status.HTTP_201_CREATED)
@require_groups([ADMIN])
async def create_ui_page(
    request: Request,
    data_in: UiPageCreate,
    service: Annotated[UiPageService, Depends(get_ui_page_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення UI сторінки: {data_in.name}")
    existing = await service.get_all(
        params={"module_id": data_in.module_id, "name": data_in.name}
    )
    if existing:
        logger.warning(
            f"⚠️ {user.username}: Сторінка '{data_in.name}' вже існує в цьому модулі"
        )
        raise db_exception.exist_exp
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: UI сторінку створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення UI сторінки: {e}")
        raise db_exception.create_exp


@router.delete("/ui_page/{ui_page_id}")
@require_groups([ADMIN])
async def delete_ui_page(
    request: Request,
    ui_page_id: int,
    service: Annotated[UiPageService, Depends(get_ui_page_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"️ {user.username}: видалення UI сторінки ID {ui_page_id}")
    item = await service.get_single(id=ui_page_id)
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    try:
        await service.delete(model=item)
        logger.info(f"✅ {user.username}: UI сторінку ID {ui_page_id} видалено")
        raise HTTPException(status_code=200, detail=settings.exc_desc.general.delete)
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка видалення UI сторінки: {e}")
        raise HTTPException(status_code=400, detail="Неможливо видалити дані")


@router.get("/ui_operation", response_model=list[UiOperationRead])
async def get_ui_operations(
    request: Request,
    service: Annotated[UiOprerationService, Depends(get_ui_operation_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f" {user.username}: запит UI операцій")
    items = await service.get_all(sort="id")
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} UI операцій")
        return items
    logger.warning(f"⚠️ {user.username}: UI операції відсутні")
    raise HTTPException(status_code=204, detail=settings.exc_desc.general.not_exist)


@router.post(
    "/ui_operation", response_model=UiOperationRead, status_code=status.HTTP_201_CREATED
)
@require_groups([ADMIN])
async def create_ui_operation(
    request: Request,
    data_in: UiOperationCreate,
    service: Annotated[UiOprerationService, Depends(get_ui_operation_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення UI операції: {data_in.name}")
    existing = await service.get_all(params={"name": data_in.name})
    if existing:
        logger.warning(f"⚠️ {user.username}: Операція '{data_in.name}' вже існує")
        raise db_exception.exist_exp
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: UI операцію створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення UI операції: {e}")
        raise db_exception.create_exp


@router.get("/access_level_ui_module", response_model=list[AccessLevelUiModuleRead])
async def get_access_level_ui_modules(
    request: Request,
    service: Annotated[
        AccessLevelUiModuleService, Depends(get_access_level_ui_module_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
    access_level_id: int = Query(None, description="Фільтр по рівню доступу"),
):
    logger.info(f" {user.username}: запит зв'язків рівнів та UI модулів")
    filters = {"access_level_id": access_level_id} if access_level_id else None
    items = await service.get_all(params=filters)
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} зв'язків")
        return items
    raise HTTPException(status_code=204, detail=settings.exc_desc.general.not_exist)


@router.post(
    "/access_level_ui_module",
    response_model=AccessLevelUiModuleRead,
    status_code=status.HTTP_201_CREATED,
)
@require_groups([ADMIN])
async def create_access_level_ui_module(
    request: Request,
    data_in: AccessLevelUiModuleCreate,
    service: Annotated[
        AccessLevelUiModuleService, Depends(get_access_level_ui_module_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"➕ {user.username}: створення доступу до UI модуля {data_in.module_id} для рівня {data_in.access_level_id}"
    )
    existing = await service.get_all(
        params={
            "access_level_id": data_in.access_level_id,
            "module_id": data_in.module_id,
        }
    )
    if existing:
        logger.warning(
            f"⚠️ {user.username}: Доступ до цього модуля для цього рівня вже існує"
        )
        raise db_exception.exist_exp
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: доступ створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення доступу: {e}")
        raise db_exception.create_exp


@router.delete("/access_level_ui_module/{access_level_ui_module_id}")
@require_groups([ADMIN])
async def delete_access_level_ui_module(
    request: Request,
    access_level_ui_module_id: int,
    service: Annotated[
        AccessLevelUiModuleService, Depends(get_access_level_ui_module_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"️ {user.username}: видалення доступу до UI модуля ID {access_level_ui_module_id}"
    )
    item = await service.get_single(id=access_level_ui_module_id)
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    try:
        await service.delete(model=item)
        logger.info(
            f"✅ {user.username}: доступ ID {access_level_ui_module_id} видалено"
        )
        raise HTTPException(status_code=200, detail=settings.exc_desc.general.delete)
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка видалення: {e}")
        raise HTTPException(status_code=400, detail="Неможливо видалити дані")


@router.get("/access_level_ui_page", response_model=list[AccessLevelUiPageRead])
async def get_access_level_ui_pages(
    request: Request,
    service: Annotated[
        AccessLevelUiPageService, Depends(get_access_level_ui_page_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
    access_level_id: int = Query(None, description="Фільтр по рівню доступу"),
):
    logger.info(f" {user.username}: запит прав на UI сторінки")
    filters = {"access_level_id": access_level_id} if access_level_id else None
    items = await service.get_all(params=filters)
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} записів прав")
        return items
    raise HTTPException(status_code=204, detail=settings.exc_desc.general.not_exist)


@router.post(
    "/access_level_ui_page",
    response_model=AccessLevelUiPageRead,
    status_code=status.HTTP_201_CREATED,
)
@require_groups([ADMIN])
async def create_access_level_ui_page(
    request: Request,
    data_in: AccessLevelUiPageCreate,
    service: Annotated[
        AccessLevelUiPageService, Depends(get_access_level_ui_page_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"➕ {user.username}: призначення операції {data_in.operation_id} на сторінку {data_in.page_id} для рівня {data_in.access_level_id}"
    )
    existing = await service.get_all(
        params={
            "access_level_id": data_in.access_level_id,
            "page_id": data_in.page_id,
            "operation_id": data_in.operation_id,
        }
    )
    if existing:
        logger.warning(f"⚠️ {user.username}: Таке право доступу вже призначено")
        raise db_exception.exist_exp
    try:
        res = await service.create(data_in)
        logger.info(f"✅ {user.username}: право створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка призначення права: {e}")
        raise db_exception.create_exp


@router.delete("/access_level_ui_page/{access_level_ui_page_id}")
@require_groups([ADMIN])
async def delete_access_level_ui_page(
    request: Request,
    access_level_ui_page_id: int,
    service: Annotated[
        AccessLevelUiPageService, Depends(get_access_level_ui_page_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"️ {user.username}: видалення права на сторінку ID {access_level_ui_page_id}"
    )
    item = await service.get_single(id=access_level_ui_page_id)
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    try:
        await service.delete(model=item)
        logger.info(f"✅ {user.username}: право ID {access_level_ui_page_id} видалено")
        raise HTTPException(status_code=200, detail=settings.exc_desc.general.delete)
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка видалення права: {e}")
        raise HTTPException(status_code=400, detail="Неможливо видалити дані")
