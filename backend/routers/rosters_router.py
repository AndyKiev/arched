import json

from pydantic import ValidationError
from starlette import status
from typing import Annotated, Optional
from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    Query,
    Request,
    HTTPException,
    UploadFile,
)
from sqlalchemy.exc import IntegrityError

from backend.auth.dependencies import require_groups, current_user_by_token
from backend.config import (
    settings,
    db_exception,
    ADMIN_USER,
    ADMIN,
    CONT_MANAGERS,
    MANAGERS,
    SPECIALISTS,
)
from backend.services.reconciliation import ReconciliationService
from backend.services.rosters import (
    GlnService,
    LegalEntityService,
    DocSourceService,
    DocTypeService,
    DocTypesBySourceService,
    SupplierService,
    SiteService,
)
from backend.schemas.rosters import (
    DiscrepancyDetailResponse,
    DiscrepancyTypeResponse,
    GlnCreate,
    GlnRead,
    ReconciliationSummaryResponse,
    LegalEntityRead,
    LegalEntityCreate,
    DocSourceRead,
    DocSourceCreate,
    DocTypeRead,
    DocTypeCreate,
    DocTypesBySourceRead,
    DocTypeUpdatePartial,
    DocSourceUpdatePartial,
    DocTypesBySourceUpdatePartial,
    ReconciliationResponse,
    ReconciliationRunRequest,
    SiteCreate,
    SiteGlnLinkCreate,
    SiteGlnLinkRead,
    SiteResponse,
    SupplierCreate,
    SupplierUpdate,
    LegalEntityPartialUpdate,
    SupplierSmallRead,
    SupplierBigRead,
    DocTypesBySourceCreate,
    DocTypeLargeRead,
)
from backend.models import (
    LegalEntity,
    DocType,
    DocSource,
    DocTypesBySource,
)
from backend.routers.dependencies import (
    get_gln_service,
    get_legal_entity_service,
    get_legal_entity_by_id,
    get_doc_sources_service,
    get_doc_types_service,
    get_doc_types_by_source_service,
    get_doc_type_by_id,
    get_doc_source_by_id,
    get_reconciliation_service,
    get_doc_types_by_source_by_id,
    get_supplier_service,
    get_site_service,
)
from backend.config.logger import Logger
from backend.schemas.users import UserRead as User

logger = Logger(__name__).get_logger()
router = APIRouter(prefix=settings.api_prefix.rosters, tags=["Settings"])


@router.get(
    "/legal_entity",
    response_model=list[LegalEntityRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups(["admin", "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_legal_entities(
    request: Request,
    service: Annotated[LegalEntityService, Depends(get_legal_entity_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    reg_number: str = Query(None, description="Список: 1,2,3"),
    name: str = Query(None, description="Введіть назву"),
    is_auchan: bool = Query(None, description="true/false"),
):
    parameters = {}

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


@router.get(
    "/legal_entity/{item_id}",
    response_model=LegalEntityRead,
)
# @require_groups(["admin", "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_legal_entity_id(
    request: Request,
    item_id: int,
    service: Annotated[LegalEntityService, Depends(get_legal_entity_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит юр особи за ID {item_id}")
    item = await service.get_all(params={"id": item_id})
    if not item:
        logger.warning(f"⚠️ {user.username}: юр особи по ID {item_id} не знайдено")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Юр особи не знайдено",
        )
    return item[0]


@router.post(
    "/legal_entity",
    response_model=LegalEntityRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": db_exception.exist_exp.detail}},
)
@require_groups([ADMIN, ADMIN_USER, CONT_MANAGERS])
async def create_legal_entity(
    request: Request,
    legal_entity_in: LegalEntityCreate,
    legal_entity_service: Annotated[
        LegalEntityService, Depends(get_legal_entity_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    legal_entity_in.method = "custom"
    logger.info(f"➕ {user.username}: створення юр. особи: {legal_entity_in.name}")
    legal_entity = legal_entity_service.get_by_reg_number(legal_entity_in.reg_number)
    if legal_entity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Юридична особа з таким кодом вже існує",
        )
    try:
        res = await legal_entity_service.create(legal_entity_in)
        logger.info(f"✅ {user.username}: юр. особу створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка IntegrityError при створенні юр. особи: {e}"
        )
        raise db_exception.create_exp


@router.patch(
    "/legal_entity",
    response_model=LegalEntityRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def update_legal_entity_partial(
    request: Request,
    legal_entity_update: LegalEntityPartialUpdate,
    legal_entity: Annotated[
        LegalEntity,
        Depends(get_legal_entity_by_id),
    ],
    service: Annotated[LegalEntityService, Depends(get_legal_entity_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"📝 {user.username}: оновлення юр. особи ID {legal_entity.id}")
    if (
        legal_entity_update.method is not None
        and legal_entity_update.method != "custom"
    ):
        logger.warning(
            f"🚫 {user.username}: спроба змінити метод на '{legal_entity_update.method}' (заборонено)"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо оновити дані",
        )
    if legal_entity.method != "custom":
        logger.warning(
            f"🚫 {user.username}: спроба оновити системну юр. особу ID {legal_entity.id}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо оновити дані",
        )
    try:
        res = await service.update(
            model=legal_entity, model_update=legal_entity_update, partial=True
        )
        logger.info(f"✅ {user.username}: юр. особу ID {legal_entity.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка при оновленні юр. особи ID {legal_entity.id}: {e}"
        )
        raise db_exception.update_exp


@router.delete(
    "/legal_entity",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def delete_legal_entity(
    request: Request,
    legal_entity_id: int,
    legal_entity: Annotated[
        LegalEntity,
        Depends(get_legal_entity_by_id),
    ],
    legal_entity_service: Annotated[
        LegalEntityService, Depends(get_legal_entity_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {user.username}: видалення юр. особи ID {legal_entity.id}")
    if legal_entity.method != "custom":
        logger.warning(
            f"🚫 {user.username}: спроба видалити системну юр. особу ID {legal_entity.id}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )
    try:
        await legal_entity_service.delete(legal_entity_id)
        logger.info(f"✅ {user.username}: юр. особу ID {legal_entity.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка при видаленні юр. особи ID {legal_entity.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.get(
    "/suppliers",
    response_model=list[SupplierBigRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_suppliers(
    request: Request,
    service: Annotated[SupplierService, Depends(get_supplier_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    supplier_code: list[int] = Query(None, description="Список: [1,2,3]"),
    name: str = Query(None, description="Введіть назву"),
):
    parameters = {}
    if supplier_code:
        parameters["supplier_code"] = supplier_code
    if name:
        parameters["name"] = name

    logger.info(f"🔎 {user.username}: запит постачальників. Параметри: {parameters}")
    items = await service.get_all(parameters)
    if items:
        logger.info(f"✅ {user.username}: отримано {len(items)} постачальників")
        return items

    logger.warning(f"⚠️ {user.username}: постачальників не знайдено")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.get(
    "/suppliers/by_legal_entities",
    response_model=list[SupplierBigRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_suppliers_by_legal_entities(
    request: Request,
    service: Annotated[LegalEntityService, Depends(get_legal_entity_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    reg_number: Optional[str] = Query(
        default=None, description="Список reg_numbers LegalEntity: 1,2,3"
    ),
):
    parameters = {}
    if reg_number:
        reg_number = reg_number.replace(" ", "")
        parameters["reg_number"] = [int(v) for v in reg_number.split(",")]
        parameters["is_auchan"] = False

    logger.info(
        f"🔎 {user.username}: запит постачальників за юр. особами: {reg_number}"
    )
    items = await service.get_all(parameters)
    if items:
        data = []
        for item in items:

            if item.suppliers:

                for supplier in item.suppliers:
                    data.append(
                        SupplierBigRead(
                            id=supplier.id,
                            supplier_code=supplier.supplier_code,
                            name=supplier.name,
                            legal_entity_reg_number=item.reg_number,
                            legal_entity=item,
                            legal_entity_id=item.id,
                        )
                    )

        logger.info(f"✅ {user.username}: знайдено {len(data)} постачальників")
        return data

    logger.warning(
        f"⚠️ {user.username}: для юр. осіб {reg_number} постачальників не знайдено"
    )
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.get(
    "/suppliers/{item_id}",
    response_model=SupplierBigRead,
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_supplier_by_id(
    request: Request,
    item_id: int,
    service: Annotated[SupplierService, Depends(get_supplier_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит постачальника за ID {item_id}")
    item = await service.get_one(item_id)
    if not item:
        logger.warning(f"⚠️ {user.username}: постачальника ID {item_id} не знайдено")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Постачальника не знайдено",
        )
    return item


@router.post(
    "/suppliers",
    response_model=SupplierSmallRead,
    status_code=status.HTTP_201_CREATED,
)
@require_groups([ADMIN, ADMIN_USER, CONT_MANAGERS])
async def create_supplier(
    request: Request,
    schema: SupplierCreate,
    service: Annotated[SupplierService, Depends(get_supplier_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення постачальника: {schema.name}")
    res = await service.create(schema)
    logger.info(f"✅ {user.username}: постачальника створено ID {res.id}")
    return res


@router.patch(
    "/suppliers/{supplier_id}",
    response_model=SupplierSmallRead,
)
@require_groups([ADMIN])
async def update_supplier(
    request: Request,
    supplier_id: int,
    schema: SupplierUpdate,
    service: Annotated[SupplierService, Depends(get_supplier_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"📝 {user.username}: оновлення постачальника ID {supplier_id}")
    item = await service.update_supplier(supplier_id, schema)
    if not item:
        logger.warning(
            f"⚠️ {user.username}: постачальника ID {supplier_id} не знайдено для оновлення"
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Постачальника не знайдено",
        )
    logger.info(f"✅ {user.username}: постачальника ID {supplier_id} оновлено")
    return item


@router.delete(
    "/suppliers/{supplier_id}",
    status_code=status.HTTP_200_OK,
)
@require_groups([ADMIN])
async def delete_supplier(
    request: Request,
    supplier_id: int,
    service: Annotated[SupplierService, Depends(get_supplier_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {user.username}: видалення постачальника ID {supplier_id}")
    success = await service.delete(supplier_id)
    if not success:
        logger.warning(
            f"⚠️ {user.username}: постачальника ID {supplier_id} не знайдено для видалення"
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Постачальника не знайдено",
        )
    logger.info(f"✅ {user.username}: постачальника ID {supplier_id} видалено")


@router.get(
    "/doc_sources",
    response_model=list[DocSourceRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_all_doc_sources(
    request: Request,
    service: Annotated[DocSourceService, Depends(get_doc_sources_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит джерел документів")
    sources = await service.get_all()

    if sources:
        logger.info(f"✅ {user.username}: отримано {len(sources)} джерел")
        return sources

    logger.warning(f"⚠️ {user.username}: джерела документів відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/doc_sources",
    response_model=DocSourceRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN])
async def create_doc_source(
    request: Request,
    data_in: DocSourceCreate,
    service: Annotated[DocSourceService, Depends(get_doc_sources_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення джерела: {data_in.name}")
    try:
        res = await service.create(model=data_in)
        logger.info(f"✅ {user.username}: джерело створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка при створенні джерела: {e}")
        raise settings.exc_desc.general.exist


@router.patch(
    "/doc_sources",
    response_model=DocSourceRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def update_doc_source_partial(
    request: Request,
    doc_source_update: DocSourceUpdatePartial,
    doc_source: Annotated[
        DocSource,
        Depends(get_doc_source_by_id),
    ],
    doc_source_service: Annotated[DocSourceService, Depends(get_doc_sources_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"📝 {user.username}: оновлення джерела ID {doc_source.id}")
    try:
        res = await doc_source_service.update(
            model=doc_source, model_update=doc_source_update, partial=True
        )
        logger.info(f"✅ {user.username}: джерело ID {doc_source.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка при оновленні джерела ID {doc_source.id}: {e}"
        )
        raise settings.exc_desc.general.exist


@router.delete(
    "/doc_sources",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def delete_doc_source(
    request: Request,
    doc_source: Annotated[
        DocSource,
        Depends(get_doc_source_by_id),
    ],
    doc_source_service: Annotated[DocSourceService, Depends(get_doc_sources_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {user.username}: видалення джерела ID {doc_source.id}")
    try:
        await doc_source_service.delete(model=doc_source)
        logger.info(f"✅ {user.username}: джерело ID {doc_source.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення джерела ID {doc_source.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити doc source.",
        )


@router.get(
    "/doc_types",
    response_model=list[DocTypeLargeRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_all_doc_types(
    request: Request,
    service: Annotated[DocTypeService, Depends(get_doc_types_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит типів документів")
    data = await service.get_all(sort="name")

    if data:
        logger.info(f"✅ {user.username}: отримано {len(data)} типів")
        return data

    logger.warning(f"⚠️ {user.username}: типи документів відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/doc_types",
    response_model=DocTypeRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN])
async def create_doc_type(
    request: Request,
    data_in: DocTypeCreate,
    service: Annotated[DocTypeService, Depends(get_doc_types_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"➕ {user.username}: створення типу документа: {data_in.name}")
    try:
        res = await service.create(model=data_in)
        logger.info(f"✅ {user.username}: тип документа створено ID {res.id}")
        return res
    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка створення типу ID: {e}")
        raise settings.exc_desc.general.exist


@router.patch(
    "/doc_types",
    response_model=DocTypeRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def update_doc_type_partial(
    request: Request,
    doc_type_update: DocTypeUpdatePartial,
    doc_type: Annotated[
        DocType,
        Depends(get_doc_type_by_id),
    ],
    doc_types_service: Annotated[DocTypeService, Depends(get_doc_types_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"📝 {user.username}: оновлення типу ID {doc_type.id}")
    try:
        res = await doc_types_service.update(
            model=doc_type, model_update=doc_type_update, partial=True
        )
        logger.info(f"✅ {user.username}: тип ID {doc_type.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка оновлення типу ID {doc_type.id}: {e}"
        )
        raise settings.exc_desc.general.exist


@router.delete(
    "/doc_types",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def delete_doc_type(
    request: Request,
    doc_type: Annotated[
        DocType,
        Depends(get_doc_type_by_id),
    ],
    doc_type_service: Annotated[DocTypeService, Depends(get_doc_types_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🗑️ {user.username}: видалення типу ID {doc_type.id}")
    try:
        await doc_type_service.delete(model=doc_type)
        logger.info(f"✅ {user.username}: тип ID {doc_type.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення типу ID {doc_type.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити doc type.",
        )


@router.get(
    "/doc_types_by_sources",
    response_model=list[DocTypesBySourceRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_all_doc_types_by_sources(
    request: Request,
    service: Annotated[
        DocTypesBySourceService, Depends(get_doc_types_by_source_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"🔎 {user.username}: запит зв'язків типів документів та джерел")
    data = await service.get_all()

    if data:
        logger.info(f"✅ {user.username}: отримано {len(data)} зв'язків")
        return data

    logger.warning(f"⚠️ {user.username}: зв'язки типів та джерел відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )


@router.post(
    "/doc_types_by_sources",
    response_model=DocTypesBySourceRead,
    status_code=status.HTTP_201_CREATED,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def create_doc_types_by_source(
    request: Request,
    data_in: DocTypesBySourceCreate,
    service: Annotated[
        DocTypesBySourceService, Depends(get_doc_types_by_source_service)
    ],
):
    try:
        return await service.create(model=data_in)
    except IntegrityError as e:
        raise settings.exc_desc.general.exist


@router.patch(
    "/doc_types_by_sources",
    response_model=DocTypesBySourceRead,
    responses={209: {"description": settings.exc_desc.general.exist}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def update_doc_types_by_source_partial(
    request: Request,
    doc_type_by_source_update: DocTypesBySourceUpdatePartial,
    doc_type_by_source: Annotated[
        DocTypesBySource,
        Depends(get_doc_types_by_source_by_id),
    ],
    doc_type_by_source_service: Annotated[
        DocTypesBySourceService, Depends(get_doc_types_by_source_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"📝 {user.username}: оновлення зв'язку джерело-тип ID {doc_type_by_source.id}"
    )
    try:
        res = await doc_type_by_source_service.update(
            model=doc_type_by_source,
            model_update=doc_type_by_source_update,
            partial=True,
        )
        logger.info(f"✅ {user.username}: зв'язок ID {doc_type_by_source.id} оновлено")
        return res
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка оновлення зв'язку ID {doc_type_by_source.id}: {e}"
        )
        raise settings.exc_desc.general.exist


@router.delete(
    "/doc_types_by_sources/",
    responses={200: {"description": settings.exc_desc.general.delete}},
)
@require_groups([ADMIN, CONT_MANAGERS])
async def delete_doc_types_by_source(
    request: Request,
    doc_type_by_source: Annotated[
        DocTypesBySource,
        Depends(get_doc_types_by_source_by_id),
    ],
    doc_type_by_source_service: Annotated[
        DocTypesBySourceService, Depends(get_doc_types_by_source_service)
    ],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"🗑️ {user.username}: видалення doc_types_by_source ID {doc_type_by_source.id}"
    )
    try:
        await doc_type_by_source_service.delete(model=doc_type_by_source)
        logger.info(f"✅ {user.username}: тип ID {doc_type_by_source.id} видалено")
        raise HTTPException(
            status_code=status.HTTP_200_OK,
            detail=settings.exc_desc.general.delete,
        )
    except IntegrityError as e:
        logger.error(
            f"❌ {user.username}: помилка видалення типу ID {doc_type_by_source.id}: {e}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити doc_types_by_source",
        )


@router.get("/sites", response_model=list[SiteResponse])
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_sites_for_filter(
    request: Request,
    service: Annotated[SiteService, Depends(get_site_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    is_active: bool = Query(True),
):
    logger.info(f"{user.username}: запит списку сайтів. Фільтр active_only={is_active}")

    try:
        result = await service.get_sites_for_filter(
            is_active=is_active,
        )
        logger.info(f"✅ {user.username}: успішно отримано {len(result)} сайтів")
        return result
    except Exception as e:
        logger.error(
            f"❌ {user.username}: помилка при отриманні списку сайтів: {str(e)}"
        )
        raise e


@router.post("/sites", status_code=201)
@require_groups([ADMIN, CONT_MANAGERS, MANAGERS])
async def create_site(
    data: SiteCreate,
    service: Annotated[SiteService, Depends(get_site_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"✅ {user.username}: створення магазину {data.code}")
    return await service.create_new_site(data)


@router.get("/glns", response_model=list[GlnRead])
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_glns(
    service: Annotated[GlnService, Depends(get_gln_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"✅ {user.username}: отримання списку GLN за зростанням")
    return await service.get_sorted_gln_list()


@router.get("/glns/{gln_value}", response_model=GlnRead)
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_gln_by_value(
    service: Annotated[GlnService, Depends(get_gln_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    gln_value: str,
):
    logger.info(f"✅ {user.username}: отримання GLN за значенням")
    return await service.get_gln_by_value(gln_value)


@router.post("/glns", status_code=201)
@require_groups([ADMIN, CONT_MANAGERS, MANAGERS])
async def create_gln(
    data: GlnCreate,
    service: Annotated[GlnService, Depends(get_gln_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"✅ {user.username}: створення GLN {data.gln}")
    return await service.create_new_gln(data)


@router.patch("/glns/toggle_is_active/{gln_id}")
async def toggle_gln_status(
    gln_id: int,
    service: Annotated[GlnService, Depends(get_gln_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"⚠️ {user.username}: зміна статусу GLN {gln_id}")
    return await service.toggle_gln_active_status(gln_id)


@router.delete("/glns/{gln_id}")
@require_groups([ADMIN, CONT_MANAGERS])
async def delete_gln(
    request: Request,
    gln_id: int,
    gln_service: Annotated[GlnService, Depends(get_gln_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    gln_item = await gln_service.get_single(gln_id)

    if not gln_item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="GLN не знайдено",
        )

    try:
        gln_value = gln_item.gln
        await gln_service.delete(gln_id)

        logger.info(f"✅ {user.username}: gln {gln_value} видалено")
        return {"status": "deleted", "gln": gln_value}

    except IntegrityError as e:
        logger.error(f"❌ {user.username}: помилка при видаленні gln {gln_value}: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неможливо видалити дані",
        )


@router.get("/site_source_le_links", response_model=list[SiteGlnLinkRead])
# @require_groups([ADMIN, "hr_content_manager", "hr_manager", "hr_specialist"])
async def get_all_site_links(
    service: Annotated[SiteService, Depends(get_site_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    is_active: bool = Query(None),
):
    logger.info(f"✅ {user.username}: отримання списку зв'язків з назвами")
    return await service.get_links_list(is_active)


@router.post("/site_source_le_links", status_code=201)
@require_groups([ADMIN, CONT_MANAGERS, MANAGERS])
async def link_site_to_gln(
    data: SiteGlnLinkCreate,
    service: Annotated[SiteService, Depends(get_site_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(
        f"✅ {user.username}: прив'язка сайту {data.site_id} до GLN {data.gln_id}"
    )
    return await service.link_to_gln(data)


@router.patch("/site_source_le_links/toggle_is_active/{site_link_id}")
async def toggle_link_status(
    site_link_id: int,
    service: Annotated[SiteService, Depends(get_site_service)],
    user: Annotated[User, Depends(current_user_by_token)],
):
    logger.info(f"⚠️ {user.username}: зміна статусу зв'язку {site_link_id}")
    return await service.toggle_link_active_status(site_link_id)


@router.post(
    "/reconciliations/run",
    status_code=status.HTTP_201_CREATED,
)
async def run_reconciliation(
    request_data: str = Form(
        ...,
        description="JSON-рядок з метаданими для запуску звірки.",
        examples=[
            json.dumps(
                {
                    "doc_source_id": 3,
                    "discrepancy_type_id": 1,
                    "from_date": "01.11.2025",
                    "to_date": "25.11.2025",
                }
            ),
        ],
    ),
    file: UploadFile | str | None = File(None),
    user: User = Depends(current_user_by_token),
    service: ReconciliationService = Depends(get_reconciliation_service),
):
    if isinstance(file, str):
        file = None

    try:
        run_params = ReconciliationRunRequest.model_validate_json(request_data)
    except ValidationError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=e.errors()
        )

    if file and not file.filename.endswith((".xlsx", ".xls")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Некоректний формат файлу. Дозволені лише .xlsx та .xls",
        )

    try:
        excel_bytes = await file.read() if file else None

        await service.run_reconciliation(
            doc_source_id=run_params.doc_source_id,
            discrepancy_type_id=run_params.discrepancy_type_id,
            user_id=user.id,
            period_start=run_params.from_date,
            period_end=run_params.to_date,
            excel_file=excel_bytes,
        )
        return HTTPException(
            status_code=status.HTTP_201_CREATED,
            detail="Звірку успішно завершено.",
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get(
    "/reconciliations/discrepancy-types",
    status_code=status.HTTP_200_OK,
    response_model=list[DiscrepancyTypeResponse],
)
async def get_discrepancy_types(
    service: ReconciliationService = Depends(get_reconciliation_service),
):
    return await service.get_discrepancy_types()


@router.get(
    "/reconciliations",
    status_code=status.HTTP_200_OK,
    response_model=list[ReconciliationResponse],
)
async def get_reconciliations_list(
    service: ReconciliationService = Depends(get_reconciliation_service),
):
    return await service.reco_repo.get_all()


@router.get(
    "/reconciliations/{reconciliation_id}",
    status_code=status.HTTP_200_OK,
    response_model=ReconciliationResponse,
)
async def get_reconciliation_summary(
    reconciliation_id: int,
    service: ReconciliationService = Depends(get_reconciliation_service),
):
    try:
        return await service.get_reconciliation_by_id(reconciliation_id)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.get(
    "/reconciliations/{reconciliation_id}/details",
    status_code=status.HTTP_200_OK,
    response_model=list[DiscrepancyDetailResponse],
)
async def get_reconciliation_discrepancies(
    reconciliation_id: int,
    service: ReconciliationService = Depends(get_reconciliation_service),
):
    try:
        return await service.get_reconciliation_details(reconciliation_id)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.get("/global-summary", response_model=ReconciliationSummaryResponse)
async def get_global_reconciliation_summary(
    service: ReconciliationService = Depends(get_reconciliation_service),
):
    try:
        return await service.get_global_summary()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e)
        )


@router.get(
    "/access_doc_types",
    response_model=list[DocTypeRead],
    responses={204: {"description": settings.exc_desc.general.not_exist}},
)
async def get_all_doc_types(
    request: Request,
    service: Annotated[DocTypeService, Depends(get_doc_types_service)],
    user: Annotated[User, Depends(current_user_by_token)],
    doc_group_id: int = Query(None, description="doc_group_id, nullable"),
    doc_source_id: int = Query(None, description="doc_source_id, nullable"),
):
    logger.info(f"🔎 {user.username}: запит типів документів")

    parameters = {"user_id": user.id}
    if doc_group_id:
        parameters["doc_group_id"] = doc_group_id
    if doc_source_id:
        parameters["doc_source_id"] = doc_source_id

    data = await service.get_all_by_access(parameters)

    if data:
        logger.info(f"✅ {user.username}: отримано {len(data)} типів")
        return data

    logger.warning(f"⚠️ {user.username}: типи документів відсутні")
    raise HTTPException(
        status_code=status.HTTP_204_NO_CONTENT,
        detail=settings.exc_desc.general.not_exist,
    )
