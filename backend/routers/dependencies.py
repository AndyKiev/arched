from typing import Annotated

from fastapi import Depends, Path
from sqlalchemy.ext.asyncio import AsyncSession
from backend.config.logger import Logger

from backend.database import db_helper
from backend.models import (
    LegalEntity,
    DocSource,
    DocType,
    DocTypesBySource,
    Doc,
    ReportGroup,
    ReportName,
    ReportCode,
    User,
    AccessGroup,
    DocGroup,
    UserAccessGroup,
)
from backend.models.access import ReportAccessGroup, DocAccessGroup
from backend.models.users import UserLegalEntity
from backend.repositories.documents import (
    DocRepository,
    DocCommentsRepository,
    DocGroupRepository,
    DocGroupTypeLinkRepository,
)
from backend.repositories.rosters import (
    DiscrepancyDetailRepository,
    DiscrepancyTypeRepository,
    GlnRepository,
    LegalEntityRepository,
    DocSourceRepository,
    DocTypeRepository,
    DocTypesBySourceRepository,
    ReconciliationRepository,
    SiteRepository,
)
from backend.repositories.reports import (
    ReportCommentsRepository,
    ReportGroupRepository,
    ReportNameRepository,
    ReportCodeRepository,
    ReportRepository,
)
from backend.repositories.users import (
    AccessLevelRepository,
    AccessLevelUiModuleRepository,
    AccessLevelUiPageRepository,
    UiModuleRepository,
    UiOprerationRepository,
    UiPageRepository,
    UiPermissionRepository,
    UserLegalEntityRepository,
    UserRepository,
    AccessGroupRepository,
    UserAccessGroupRepository,
    ReportAccessGroupRepository,
    DocAccessGroupRepository,
)
from backend.services import LegalEntityService
from backend.repositories.rosters import SupplierRepository
from backend.services.documents import (
    DocService,
    DocGroupService,
    DocGroupTypeLinkService,
)
from backend.services.documents import DocService, DocGroupService
from backend.services.reconciliation import ReconciliationService
from backend.services.rosters import (
    GlnService,
    SupplierService,
    DocSourceService,
    DocTypeService,
    DocTypesBySourceService,
    SiteService,
)
from backend.services.reports import (
    ReportCommentService,
    ReportGroupService,
    ReportNameService,
    ReportCodeService,
    ReportService,
)
from backend.services.documents import DocCommentService
from backend.services.users import (
    AccessLevelService,
    AccessLevelUiModuleService,
    AccessLevelUiPageService,
    UiOprerationService,
    UiModuleService,
    UiPageService,
    UiPermissionService,
    UserLegalEntityService,
    UserService,
    AccessGroupService,
    UserAccessGroupService,
    ReportAccessGroupService,
    DocAccessGroupService,
)
from backend.utils.base.provider_factory import ProviderFactory


async def get_legal_entity_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> LegalEntityService:
    return LegalEntityService(LegalEntityRepository(session=session))


async def get_legal_entity_by_id(
    legal_entity_id: Annotated[int, Path],
    legal_entity_service: LegalEntityService = Depends(get_legal_entity_service),
) -> LegalEntity:
    return await legal_entity_service.get_single(id=legal_entity_id)


async def get_supplier_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> SupplierService:
    return SupplierService(SupplierRepository(session=session))


async def get_doc_sources_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DocSourceService:
    return DocSourceService(DocSourceRepository(session=session))


async def get_doc_source_by_id(
    doc_source_id: Annotated[int, Path],
    doc_source_service: Annotated[DocSourceService, Depends(get_doc_sources_service)],
) -> DocSource:
    return await doc_source_service.get_single(id=doc_source_id)


async def get_doc_types_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DocTypeService:
    return DocTypeService(DocTypeRepository(session=session))


async def get_doc_type_by_id(
    doc_type_id: Annotated[int, Path],
    doc_type_service: Annotated[DocTypeService, Depends(get_doc_types_service)],
) -> DocType:
    return await doc_type_service.get_single(id=doc_type_id)


async def get_doc_types_by_source_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DocTypesBySourceService:
    return DocTypesBySourceService(DocTypesBySourceRepository(session=session))


async def get_doc_types_by_source_by_id(
    doc_types_by_source_id: Annotated[int, Path],
    doc_types_by_source_service: Annotated[
        DocTypesBySourceService, Depends(get_doc_types_by_source_service)
    ],
) -> DocTypesBySource:
    return await doc_types_by_source_service.get_single(id=doc_types_by_source_id)


async def get_doc_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DocService:
    return DocService(DocRepository(session=session))


async def get_doc_by_id(
    doc_id: Annotated[int, Path],
    doc_service: Annotated[DocService, Depends(get_doc_service)],
) -> Doc:
    return await doc_service.get_single(id=doc_id)


async def get_doc_comment_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DocCommentService:
    return DocCommentService(DocCommentsRepository(session=session))


async def get_reports_comment_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ReportCommentService:
    return ReportCommentService(ReportCommentsRepository(session=session))


async def get_report_group_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ReportGroupService:
    return ReportGroupService(ReportGroupRepository(session=session))


async def get_report_group_by_id(
    report_group_id: Annotated[int, Path],
    report_group_service: ReportGroupService = Depends(get_report_group_service),
) -> ReportGroup:
    return await report_group_service.get_single(id=report_group_id)


async def get_report_name_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ReportNameService:
    return ReportNameService(ReportNameRepository(session=session))


async def get_report_name_by_id(
    report_name_id: Annotated[int, Path],
    report_name_service: ReportNameService = Depends(get_report_name_service),
) -> ReportName:
    return await report_name_service.get_single(id=report_name_id)


async def get_report_code_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ReportCodeService:
    return ReportCodeService(ReportCodeRepository(session=session))


async def get_report_code_by_id(
    report_code_id: Annotated[int, Path],
    report_code_service: ReportCodeService = Depends(get_report_code_service),
) -> ReportCode:
    return await report_code_service.get_single(id=report_code_id)


async def get_report_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ReportService:
    return ReportService(ReportRepository(session=session))


async def get_site_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> SiteService:
    return SiteService(SiteRepository(session=session))


async def get_gln_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> GlnService:
    return GlnService(GlnRepository(session=session))


async def get_user_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> UserService:
    return UserService(UserRepository(session=session))


async def get_user_by_id(
    user_id: Annotated[int, Path],
    user_service: UserService = Depends(get_user_service),
) -> User:
    return await user_service.get_single(id=user_id)


async def get_access_group_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> AccessGroupService:
    return AccessGroupService(AccessGroupRepository(session=session))


async def get_access_group_by_id(
    access_group_id: Annotated[int, Path],
    access_group_service: AccessGroupService = Depends(get_access_group_service),
) -> AccessGroup:
    return await access_group_service.get_single(id=access_group_id)


async def get_doc_group_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DocGroupService:
    return DocGroupService(DocGroupRepository(session=session))


async def get_doc_group_by_id(
    doc_group_id: Annotated[int, Path],
    doc_group_service: DocGroupService = Depends(get_doc_group_service),
) -> DocGroup:
    return await doc_group_service.get_single(id=doc_group_id)


async def get_user_access_group_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> UserAccessGroupService:
    return UserAccessGroupService(UserAccessGroupRepository(session=session))


async def get_user_access_group_by_id(
    user_access_group_id: Annotated[int, Path],
    user_access_group_service: UserAccessGroupService = Depends(
        get_user_access_group_service
    ),
) -> UserAccessGroup:
    return await user_access_group_service.get_single(id=user_access_group_id)


async def get_report_access_group_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ReportAccessGroupService:
    return ReportAccessGroupService(ReportAccessGroupRepository(session=session))


async def get_report_access_group_by_id(
    report_access_group_id: Annotated[int, Path],
    report_access_group_service: ReportAccessGroupService = Depends(
        get_report_access_group_service
    ),
) -> ReportAccessGroup:
    return await report_access_group_service.get_single(id=report_access_group_id)


async def get_doc_access_group_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DocAccessGroupService:
    return DocAccessGroupService(DocAccessGroupRepository(session=session))


async def get_doc_access_group_by_id(
    doc_access_group_id: Annotated[int, Path],
    doc_access_group_service: DocAccessGroupService = Depends(
        get_doc_access_group_service
    ),
) -> DocAccessGroup:
    return await doc_access_group_service.get_single(id=doc_access_group_id)


async def get_doc_group_type_link_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DocGroupTypeLinkService:
    return DocGroupTypeLinkService(DocGroupTypeLinkRepository(session=session))


async def get_reconciliation_repository(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ReconciliationRepository:
    return ReconciliationRepository(session=session)


async def get_discrepancy_detail_repository(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DiscrepancyDetailRepository:
    return DiscrepancyDetailRepository(session=session)


async def get_discrepancy_type_repository(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DiscrepancyTypeRepository:
    return DiscrepancyTypeRepository(session=session)


async def get_reco_doc_source_repository(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DocSourceRepository:
    return DocSourceRepository(session=session)


async def get_reco_doc_repository(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> DocRepository:
    return DocRepository(session=session)


async def get_reco_report_repository(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ReportRepository:
    return ReportRepository(session=session)


async def get_reco_report_code_repository(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ReportCodeRepository:
    return ReportCodeRepository(session=session)


async def get_reco_report_name_repository(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ReportNameRepository:
    return ReportNameRepository(session=session)


async def get_reco_gln_repository(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> GlnRepository:
    return GlnRepository(session=session)


async def get_provider_factory(
    gln_repo: GlnRepository = Depends(get_reco_gln_repository),
    session: AsyncSession = Depends(db_helper.session_getter),
) -> ProviderFactory:

    logger = Logger("RECONCILIATION_PROVIDER").get_logger()

    return ProviderFactory(logger=logger, gln_repo=gln_repo, session=session)


async def get_reconciliation_service(
    session: AsyncSession = Depends(db_helper.session_getter),
    provider_factory: ProviderFactory = Depends(get_provider_factory),
) -> ReconciliationService:
    return ReconciliationService(
        reco_repo=ReconciliationRepository(session),
        detail_repo=DiscrepancyDetailRepository(session),
        discrepancy_type_repo=DiscrepancyTypeRepository(session),
        doc_source_repo=DocSourceRepository(session),
        doc_repo=DocRepository(session),
        report_repo=ReportRepository(session),
        report_code_repo=ReportCodeRepository(session),
        report_name_repo=ReportNameRepository(session),
        provider_factory=provider_factory,
    )


async def get_user_legal_entity_service(
    session: AsyncSession = Depends(db_helper.session_getter),
) -> UserLegalEntityService:
    return UserLegalEntityService(
        repository=UserLegalEntityRepository(session),
        le_repo=LegalEntityRepository(session),
        user_repo=UserRepository(session),
    )


async def get_user_legal_entity_by_id(
    user_legal_entity_id: Annotated[int, Path],
    user_legal_entity_service: Annotated[
        DocTypeService, Depends(get_user_legal_entity_service)
    ],
) -> UserLegalEntity:
    return await user_legal_entity_service.get_single(id=user_legal_entity_id)


async def get_ui_permission_service(
    session: AsyncSession = Depends(db_helper.session_getter),
):
    return UiPermissionService(UiPermissionRepository(session))


async def get_access_level_service(
    session: AsyncSession = Depends(db_helper.session_getter),
):
    return AccessLevelService(AccessLevelRepository(session))


async def get_ui_module_service(
    session: AsyncSession = Depends(db_helper.session_getter),
):
    return UiModuleService(UiModuleRepository(session))


async def get_ui_page_service(
    session: AsyncSession = Depends(db_helper.session_getter),
):
    return UiPageService(UiPageRepository(session))


async def get_ui_operation_service(
    session: AsyncSession = Depends(db_helper.session_getter),
):
    return UiOprerationService(UiOprerationRepository(session))


async def get_access_level_ui_module_service(
    session: AsyncSession = Depends(db_helper.session_getter),
):
    return AccessLevelUiModuleService(AccessLevelUiModuleRepository(session))


async def get_access_level_ui_page_service(
    session: AsyncSession = Depends(db_helper.session_getter),
):
    return AccessLevelUiPageService(AccessLevelUiPageRepository(session))
