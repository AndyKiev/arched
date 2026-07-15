import requests
from sqlalchemy import select

from backend.config.logger import Logger
from backend.database import db_helper
from backend.models import (
    AuchanToken,
    Doc,
)

logger = Logger(__name__).get_logger()


# def get_proxy(user_creds):
#     proxy_url = f"http://{user_creds['user']}:{quote(user_creds['password'], safe='')}@proxy:3128"
#     return {"http": proxy_url, "https": proxy_url}


def get_proxy():
    return {"http": "http://proxy:3128", "https": "http://proxy:3128"}


async def get_companies(db_helper):

    async with db_helper.session_factory() as session:
        query = await session.execute(
            select(AuchanToken).where(AuchanToken.activate == True)
        )
        companies = {item[0].legal_entity_id: item[0].token for item in query.all()}

    return companies


async def get_doc_names(db_helper, user_creds, request_creds, company_id, token):

    async with db_helper.session_factory() as session:
        stmt = (
            select(Doc)
            .where(
                Doc.status == "ready",
                Doc.auchan_legal_entity_id == company_id,
                Doc.doc_source_id == 2,
            )
            .order_by("id")
        )
        results = await session.execute(stmt)
        documents = results.scalars().all()

        for doc in documents:

            if doc.date:
                date_ = doc.date
            else:
                date_ = doc.date_created

            file_path_part1 = request_creds["save"]
            file_path_to_save = f"{doc.doc_type_id:03d}/{doc.doc_source_id:02d}/{date_:%Y%m%d}/{doc.number}/"
            file_path_to_db = (
                f"{doc.doc_type_id:03d}/{doc.doc_source_id:02d}/{date_:%Y%m%d}/doc_num/"
            )

            (file_path_part1 / file_path_to_save).mkdir(parents=True, exist_ok=True)

            endpoint = r"/api/v2/documents/{document_id}/archive"
            url = f"{request_creds['host']}{endpoint}"
            headers = {"Authorization": token}
            proxy = get_proxy()
            params = {
                "with_instruction": 0,
                "with_xml_preview": 0,
            }

            try:
                response = requests.get(
                    url.format(document_id=doc.external_id),
                    headers=headers,
                    proxies=proxy,
                    params=params,
                    stream=True,
                    timeout=(
                        request_creds["connect_timeout"],
                        request_creds["read_timeout"],
                    ),
                    allow_redirects=True,
                    verify=True,
                )

                try:
                    file_name = response.headers._store["content-disposition"][1].split(
                        '"'
                    )[1]
                except Exception as e:
                    file_name = doc.name + ".zip"

                with open(file_path_part1 / file_path_to_save / file_name, "wb") as f:
                    for chunk in response.iter_content(chunk_size=1024 * 64):
                        if chunk:
                            f.write(chunk)

                logger.info(f"✅ Документ збережено у: {file_path_to_save}{file_name}")
                doc.file_path = f"{file_path_to_db}{file_name}"
                doc.status = "success"
            except Exception as e:
                logger.error(f"❌ Помилка 1: {e}")

            endpoint = r"/api/v2/documents/{document_id}/pdf/print"
            url = f"{request_creds['host']}{endpoint}"

            try:
                response = requests.get(
                    url.format(document_id=doc.external_id),
                    headers=headers,
                    proxies=proxy,
                    stream=True,
                    timeout=(
                        request_creds["connect_timeout"],
                        request_creds["read_timeout"],
                    ),
                    allow_redirects=True,
                    verify=True,
                )

                try:
                    file_name = response.headers._store["content-disposition"][1].split(
                        '"'
                    )[1]
                except Exception as e:
                    file_name = doc.name + ".pdf"

                with open(file_path_part1 / file_path_to_save / file_name, "wb") as f:
                    for chunk in response.iter_content(chunk_size=1024 * 64):
                        if chunk:
                            f.write(chunk)

                logger.info(f"✅ Документ збережено у: {file_path_to_save}{file_name}")
                doc.file_path = f"{doc.file_path};{file_path_to_db}{file_name}"
                doc.status = "success"
                await session.commit()
            except Exception as e:
                logger.error(f"❌ Помилка 2: {e}")

            # TODO update external status
            await session.commit()

    return


async def main(user_creds, request_creds):
    logger.info("✅ Запуск процесу...")
    auchan_companies = await get_companies(db_helper)

    for company_id, token in auchan_companies.items():
        await get_doc_names(db_helper, user_creds, request_creds, company_id, token)
