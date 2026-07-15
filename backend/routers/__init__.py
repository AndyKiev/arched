from fastapi import APIRouter

from backend.routers.documents_router import router as documents_router
from backend.routers.rosters_router import router as rosters_router
from backend.routers.users_router import router as users_router
from backend.routers.reports_router import router as reports_router


router = APIRouter()

router.include_router(users_router)
router.include_router(rosters_router)
router.include_router(documents_router)
router.include_router(reports_router)
