from datetime import datetime

import httpx
from urllib.parse import quote


class EdinClient:
    def __init__(
        self,
        client: httpx.AsyncClient,
        user_creds: dict,
        request_creds: dict,
        logger,
        token: str = None,
    ):
        self.client = client
        self.user_creds = user_creds
        self.request_creds = request_creds
        self.host = self.request_creds.get("host")
        self.token = token
        self.headers = {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "Authorization": str(token) if token else None,
        }
        self.logger = logger

    @classmethod
    async def create(
        cls, client: httpx.AsyncClient, user_creds: dict, request_creds: dict, logger
    ):
        instance = cls(client, user_creds, request_creds, logger)
        success = await instance.login(
            user_creds.get("user"), user_creds.get("password")
        )
        if not success:
            raise ConnectionError("Failed to authorize in EDIN")
        return instance

    async def login(self, email: str, password: str) -> bool:
        url = f"{self.host}/api/authorization/hash"
        data = {"email": email, "password": password}
        try:
            response = await self.client.post(url, data=data)
            response.raise_for_status()
            res_json = response.json()
            self.token = res_json.get("SID") or res_json.get("hash")
            if self.token:
                self.headers["Authorization"] = str(self.token)
                self.logger.info(f"Успішна авторизація в EDIN: {email}")
                return True
        except Exception as e:
            self.logger.error(f"Помилка авторизації: {e}")
        return False

    async def _search_documents(self, gln: str, payload: dict):
        url = f"{self.host}/api/eds/docs/search"
        params = {"gln": gln}
        try:
            response = await self.client.post(
                url, params=params, json=payload, headers=self.headers
            )
            response.raise_for_status()
            return response.json() or {}
        except Exception as e:
            self.logger.error(f"Помилка при пошуку документів (GLN: {gln}): {e}")
            return {}

    async def _get_all(self, gln: str, base_payload: dict):
        all_items = []
        offset = 0
        page_size = 100
        while True:
            current_payload = base_payload.copy()
            current_payload["limit"] = {"offset": str(offset), "count": page_size}
            self.logger.info(f"[{gln}] Завантаження сторінки: offset={offset}...")
            response_data = await self._search_documents(gln, current_payload)
            items = response_data.get("items", [])
            if not items:
                break
            all_items.extend(items)
            if len(items) < page_size:
                break
            offset += page_size
        self.logger.info(f"[{gln}] Всього зібрано документів: {len(all_items)}")
        return all_items

    async def fetch_ttn(self, gln: str, direction: str, period: tuple | None = None):
        self.logger.info(f"Запит TTN для GLN {gln} ({direction})")
        search_payload = {
            "statuses": [4, 5, 6] if direction == "in" else [2, 3, 6],
            "type": [{"type": 132}],
            "limit": {"offset": "0", "count": 101},
            "direction": {
                "type": "EQ",
                "sender": [gln] if direction == "out" else [],
                "receiver": [gln] if direction == "in" else [],
            },
            "extraParams": [
                {
                    "operator": "AND",
                    "type": "EQUALS",
                    "value": "7",
                    "fieldName": "sub_status_id",
                }
            ],
            "archive": False,
            "loadChain": True,
            "loadTags": True,
            "families": [1, 7, 8],
            "exchangeStatus": [],
            "tags": [],
            "multiExtraParams": [],
        }

        if period:
            search_payload["docDate"] = {
                "startTimestamp": int(period[0].timestamp()),
                "finishTimestamp": int(period[1].timestamp()),
            }

        return await self._get_all(gln, search_payload)

    async def get_identifiers(self, gln: str) -> dict:
        url = f"{self.host}/api/oas/identifiers"
        params = {"gln": gln, "with_parents": "true"}
        try:
            self.logger.info(f"Запит ідентифікаторів для {gln}")
            response = await self.client.get(url, params=params, headers=self.headers)
            response.raise_for_status()
            return response.json() or {}
        except Exception as e:
            self.logger.error(f"Помилка ідентифікаторів GLN {gln}: {e}")
            return {}

    async def get_external_identifiers(self, gln: str, target_gln: str) -> list:
        url = f"{self.host}/api/oas/identifiers"
        params = {"gln": gln, "query": target_gln}
        try:
            self.logger.info(f"Пошук зовнішнього GLN {target_gln}")
            response = await self.client.get(url, params=params, headers=self.headers)
            response.raise_for_status()
            data = response.json()
            return data if isinstance(data, list) else []
        except Exception as e:
            self.logger.error(f"Помилка зовнішніх ідентифікаторів {target_gln}: {e}")
            return []

    @staticmethod
    def get_local_proxy_url(user_creds: dict) -> str:
        login = user_creds.get("proxy_login")
        password = quote(user_creds.get("proxy_password", ""), safe="")
        return f"http://{login}:{password}@proxy:3128"

    @staticmethod
    def get_proxy_url() -> str:
        return "http://proxy:3128"

    async def get_document_body(
        self, doc_uuid: str, gln: str, fmt: str
    ) -> tuple[bytes, str | None]:
        url = f"{self.host}/api/eds/doc/ettn/body"
        params = {
            "gln": gln,
            "doc_uuid": doc_uuid,
            "response_type": "bytes",
            "format": fmt,
        }

        if fmt == "zip":
            params["include_pdf"] = "true"

        try:
            self.logger.info(f"Завантаження тіла документа {doc_uuid} ({fmt})")
            response = await self.client.get(url, params=params, headers=self.headers)
            response.raise_for_status()

            return response.content, fmt
        except Exception as e:
            self.logger.error(f"Помилка завантаження тіла {doc_uuid}: {e}")
            return b"", None
