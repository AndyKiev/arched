from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import ORJSONResponse
from starlette.staticfiles import StaticFiles

from backend.database import db_helper


@asynccontextmanager
async def lifespan(app: FastAPI):
    # startup
    yield
    # shutdown
    await db_helper.dispose()


def register_static_docs_routes(app: FastAPI):
    @app.get("/docs", include_in_schema=False)
    async def custom_swagger_ui_html():
        return get_swagger_ui_html(
            openapi_url=app.openapi_url,
            title="Archive - Swagger UI",
            swagger_js_url="utils/assets/swagger-ui-bundle.js",
            swagger_css_url="utils/assets/swagger-ui.css",
        )


def create_app(
    create_custom_static_urls: bool = False,
) -> FastAPI:
    app = FastAPI(
        default_response_class=ORJSONResponse,
        lifespan=lifespan,
        docs_url=None if create_custom_static_urls else "/docs",
        title="Archive API",
    )
    if create_custom_static_urls:
        assets_path = Path(__file__).resolve().parent
        app.mount("/utils", StaticFiles(directory=str(assets_path)), name="assets")
        register_static_docs_routes(app)
    return app
