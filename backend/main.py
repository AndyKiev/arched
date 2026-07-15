import uvicorn
from starlette.middleware.cors import CORSMiddleware

from backend.config import settings
from backend.middleware.logging import LoggingMiddleware
from backend.routers import router
from backend.utils.create_fastapi_app import create_app
import warnings

warnings.filterwarnings("ignore", message=".*TripleDES.*")
app = create_app(
    create_custom_static_urls=True,
)


app.include_router(router)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors.origins,
    allow_credentials=settings.cors.credentials,
    allow_methods=settings.cors.methods,
    allow_headers=settings.cors.headers,
)

app.add_middleware(LoggingMiddleware)


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=settings.run.host,
        port=settings.run.port,
        reload=True,
    )
