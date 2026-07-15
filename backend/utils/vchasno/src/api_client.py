import time
from urllib.parse import quote
import requests
from backend.config.logger import Logger

logger = Logger(__name__).get_logger()


class VchasnoClient:
    def __init__(self, request_creds: dict, proxies: dict):
        self.host = request_creds.get("host", "").rstrip("/")
        self.connect_timeout = float(request_creds.get("connect_timeout", 10.0))
        self.read_timeout = float(request_creds.get("read_timeout", 30.0))
        self.sleep_between_pages = float(request_creds.get("sleep_between_pages", 1.0))
        self.proxies = proxies

    # for local tests
    @staticmethod
    def get_local_proxy_url(user_creds: dict) -> str:
        login = user_creds.get("proxy_login")
        password = quote(user_creds.get("proxy_password", ""), safe="")
        return {
            "http": f"http://{login}:{password}@proxy:3128",
            "https": f"http://{login}:{password}@proxy:3128",
        }

    def _get_paginated_request(
        self, endpoint: str, params: dict, token: str
    ) -> list[dict]:
        url = f"{self.host}{endpoint}"
        headers = {"Authorization": token}
        all_items = []
        cursor = None

        while True:
            if cursor:
                params["cursor"] = cursor

            try:
                response = requests.get(
                    url,
                    headers=headers,
                    proxies=self.proxies,
                    params=params,
                    timeout=(self.connect_timeout, self.read_timeout),
                    verify=True,
                )

                if response.status_code == 429:
                    delay = float(response.headers.get("Retry-After", 1.0))
                    time.sleep(delay)
                    continue

                response.raise_for_status()
                data = response.json() or {}

                items = data.get("documents", [])
                all_items.extend(items)

                cursor = data.get("next_cursor")
                if not cursor:
                    break

            except Exception as e:
                logger.error(f"Помилка запиту до Вчасно ({endpoint}): {e}")
                break

            time.sleep(self.sleep_between_pages)

        time.sleep(2)
        return all_items

    def get_out_documents(self, period: tuple[str, str], token: str) -> list[dict]:
        params = {
            "date_from": period[0],
            "date_to": period[1],
            "with_tags": 1,
            "with_document_fields": 1,
            "with_recipients": 1,
            "with_connections": 1,
        }
        return self._get_paginated_request("/api/v2/documents", params, token)

    def get_in_documents(self, period: tuple[str, str], token: str) -> list[dict]:
        params = {
            "date_created_from": period[0],
            "date_created_to": period[1],
            "with_document_fields": 1,
            "with_recipients": 1,
            "with_connections": 1,
        }
        return self._get_paginated_request("/api/v2/incoming-documents", params, token)
