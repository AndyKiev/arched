import httpx
from backend.config.config import settings
from backend.config.logger import Logger
from backend.database import db_helper
from backend.models.documents import DocSource
from backend.repositories.rosters import GlnRepository
from backend.utils.edin.src.adapter import EdinDocumentAdapter

from backend.utils.medoc.src.adapter import MedocAdapter
from backend.utils.edin.src.edin_client import EdinClient
from backend.utils.medoc.src.api_client import MedocClient
from backend.utils.vchasno.src.adapter import VchasnoAdapter
from backend.utils.vchasno.src.api_client import VchasnoClient


class ProviderFactory:
    def __init__(self, logger: Logger, gln_repo: GlnRepository, session):
        self.logger = logger
        self.gln_repo = gln_repo
        self.session = session

    async def get_document_provider(self, doc_source: DocSource):
        source_key = doc_source.name.lower()

        if "edi_n" in source_key:
            user_creds = {
                "user": settings.edin.login,
                "password": settings.edin.password,
                "proxy_login": "UKR0044190",  # for local testing
                "proxy_password": "@MStar_1515",  # for local testing
            }
            request_creds = {"host": settings.edin.url}
            proxy_url = EdinClient.get_local_proxy_url(user_creds)
            http_client = httpx.AsyncClient(proxy=proxy_url, timeout=60.0)

            edin_client = await EdinClient.create(
                client=http_client,
                user_creds=user_creds,
                request_creds=request_creds,
                logger=self.logger,
            )
            return EdinDocumentAdapter(edin_client, self.logger, self.gln_repo)

        elif "m.e.doc" in source_key:
            request_creds = {"host": settings.medoc.url}

            http_client = httpx.AsyncClient(timeout=60.0, trust_env=False)
            medoc_client = MedocClient(
                client=http_client, request_credentials=request_creds
            )
            return MedocAdapter(medoc_client, self.logger, self.session)

        elif "вчасно" in source_key:
            request_creds = {"host": settings.vchasno.url}
            user_creds = {
                "proxy_login": "UKR0044190",  # for local tests
                "proxy_password": "@MStar_1515",  # for local tests
            }
            proxies = VchasnoClient.get_local_proxy_url(user_creds)
            vchasno_client = VchasnoClient(request_creds, proxies)
            return VchasnoAdapter(vchasno_client, self.logger)
        else:
            raise ValueError(
                f"Невідомий або непідтримуваний провайдер: {doc_source.name}"
            )
