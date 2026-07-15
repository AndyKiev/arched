import httpx


class MedocClient:
    def __init__(self, client: httpx.AsyncClient, request_credentials: dict):
        self.client = client
        self.request_credentials = request_credentials
        self.host = request_credentials.get("host")
        # self.org_id = 779
        # self.org_id = 787
        # self.org_id = 790
        # self.org_id = 788
        # self.org_id = 781
        # self.org_id = 789
        # self.org_id = 784

        # TODO перенести в БД.
        # Додатки вивантаження інфи за період, напр. останні 2 міс., + додати перевірку дублів
        """
        ТОВ "ТРЕЙД МАРКЕТ Ф.К.А.У."	35030945	787
        ТОВ"Ф.К.С."	41299013	790
        ТОВ"АШАН УКРАЇНА ГІПЕРМАРКЕТ"	35442481	779
        Ф.К.А.У. ТОВ	34429763	788
        ТОВ "РІАЛ ІСТЕЙТ Ф. К. А. У."	34431547	781
        ТОВ "АТЛАНТ ФІНАНС"	38347098	789
        ТОВ "С.П.Т."	37688139	784
        """

    async def _get_request(self, url: str, params: dict) -> list:
        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            return response.json() or []
        except Exception as e:
            print(e)
            return []

    async def get_primary_documents(
        self, org_id: int, period: tuple, direction: str
    ) -> list:
        url = f"{self.host}/Info/GetPrimaryReestr"

        # moveType: 1 - вихідні, 2 - вхідні
        settings = {
            "out": {"docType": 10111, "moveType": 1},
            "in": {"docType": -1, "moveType": 2},
        }

        current_setup = settings.get(direction, settings["out"])

        params = {
            "idOrg": org_id,
            "docType": current_setup["docType"],
            "moveType": current_setup["moveType"],
            "dateFrom": period[0],
            "dateEnd": period[1],
        }

        data = await self._get_request(url, params)

        return [
            {
                "cardcode": item.get("cardcode"),
                "partner_edrpou": item.get("partner_edrpou"),
                "partner_name": item.get("partner_name"),
                "doc_type": item.get("doc_type"),
                "docsum": item.get("docsum"),
                "status": item.get("status"),
                "direction": direction,
            }
            for item in data
        ]

    async def get_doc_info(self, org_id: int, data: dict) -> dict:
        url = f"{self.host}/Info/GetDocInfo"

        params = {
            "idOrg": org_id,
            "cardcode": data["cardcode"],
        }

        response = await self._get_request(url, params)
        if not response:
            return {}

        json_data = response[0]

        json_data["PARTNER_ERDPOU"] = data["partner_edrpou"]
        json_data["PARTNER_NAME"] = data["partner_name"]
        json_data["DOCSUM"] = data["docsum"]
        json_data["DOCSTATUS"] = data["status"]
        json_data["DIRECTION"] = data["direction"]

        return json_data

    async def get_doc_info_small(self, org_id: int, data: dict) -> dict:
        url = f"{self.host}/Info/GetDocInfo"

        params = {
            "idOrg": org_id,
            "cardcode": data["cardcode"],
        }

        response = await self._get_request(url, params)
        if not response:
            return {}

        json_data = response[0]

        return json_data

    async def get_doc_pdf(self, org_id: int, doc_id: str):
        url = f"{self.host}/Info/PrintDocPDF"
        params = {"idOrg": org_id, "docID": doc_id, "facsimile": True}
        return await self._get_request(url, params)

    async def get_doc_appendix(self, org_id: int, doc_id: str):
        url = f"{self.host}/Info/GetDocAppendix"
        params = {"idOrg": org_id, "docID": doc_id}
        return await self._get_request(url, params)

    async def get_reports(
        self, org_id: int, char_code: str | None = None, period: tuple = None
    ) -> list:
        url = f"{self.host}/Info/DocumentsDataSet"

        conditions = ["SENDSTT = 9"]

        if char_code:
            conditions.append(f"CHARCODE = '{char_code}'")

        if period is not None:
            conditions.append(f"CRTDATE BETWEEN '{period[0]}' AND '{period[1]}'")

        cond_string = " AND ".join(conditions)

        params = {
            "idOrg": org_id,
            "inTrash": False,
            "condString": cond_string,
        }
        return await self._get_request(url, params)

    async def update_report(self, org_id: int, item: dict) -> dict:
        code = int(item.get("CODE"))
        url = f"{self.host}/Info/DocumentsDataSet"
        cond_string = f"SENDSTT = 9 AND IDPARENT={code}"
        params = {
            "idOrg": org_id,
            "inTrash": False,
            "condString": cond_string,
        }

        response = await self._get_request(url, params)
        codes = [str(code)]
        for r in response:
            codes.append(str(int(r.get("CODE"))))

        item.update({"codes": ",".join(list(set(codes)))})

        # comment
        response2 = await self.get_doc_info_small(org_id, {"cardcode": code})
        comment = response2["NOTATION"]
        if comment:
            item.update({"comment": comment, "user": response2["CRTUNAME"]})

        return item

    async def get_report_pdf(self, org_id: int, card_code: str) -> list:
        url = f"{self.host}/Info/PrintDocPDF"
        params = {"idOrg": org_id, "cardCode": card_code, "facsimile": True}
        return await self._get_request(url, params)

    async def get_report_kvt(self, org_id: int, card_code: str) -> list:
        url = f"{self.host}/Info/GetDocKVT"
        params = {"idOrg": org_id, "cardCode": card_code}
        return await self._get_request(url, params)

    async def get_id_orgs(self, edrpou: str):
        url = f"{self.host}/System/GetOrgCode"
        params = {"edrpou": edrpou}
        return await self._get_request(url, params)
