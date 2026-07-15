from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError

from backend.repositories.reports import ReportGroupRepository
from backend.services.base_service import BaseCommentService, BaseService


class ReportNameService(BaseService):
    pass


class ReportCodeService(BaseService):
    pass


class ReportGroupService(BaseService):
    def __init__(self, repository: ReportGroupRepository):
        super().__init__(repository)

    async def get_access_report_groups(self, user_id: int):
        try:
            result = await self.repository.get_access_report_group_all(user_id)
            return result
        except IntegrityError:
            await self.repository.session.rollback()
            raise HTTPException(
                status_code=400,
                detail="Error",
            )


class ReportService(BaseService):
    pass


class ReportCommentService(BaseCommentService):
    pass
