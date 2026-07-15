import pandas as pd
import asyncio
from sqlalchemy import select
from backend.database.db_helper import db_helper
from backend.models.rosters import Site, Gln, DocSourcesSitesLink


async def migrate_auchan_gln_data(file_path: str):
    AUCHAN_LEGAL_ENTITY_ID = 3599
    DOC_SOURCE_ID = 4

    df = pd.read_excel(file_path, sheet_name=0, dtype={"№ GLN": str, "ST": str})

    print(f"Повна розмірність таблиці: {df.shape}")
    print(f"Колонки: {df.columns.tolist()}")

    async with db_helper.session_factory() as session:
        try:
            for index, row in df.iterrows():
                gln_str = str(row["№ GLN"]).strip()
                if not gln_str or gln_str == "nan":
                    continue

                res_gln = await session.execute(select(Gln).where(Gln.gln == gln_str))
                gln_obj = res_gln.scalar_one_or_none()

                if not gln_obj:
                    gln_obj = Gln(gln=gln_str, is_active=True)
                    session.add(gln_obj)
                    await session.flush()

                site_code = str(row["ST"]).strip()
                if not site_code or site_code == "nan":
                    continue

                res_site = await session.execute(
                    select(Site).where(Site.code == site_code)
                )
                site_obj = res_site.scalar_one_or_none()

                if not site_obj:
                    site_obj = Site(
                        code=site_code,
                        name=str(row["Магазин"]).strip(),
                        short_name=str(row["ACRONIM"]).strip()[:8],
                    )
                    session.add(site_obj)
                    await session.flush()

                res_link = await session.execute(
                    select(DocSourcesSitesLink).where(
                        DocSourcesSitesLink.doc_source_id == DOC_SOURCE_ID,
                        DocSourcesSitesLink.site_id == site_obj.id,
                        DocSourcesSitesLink.gln_id == gln_obj.id,
                        DocSourcesSitesLink.auchan_legal_entity_id
                        == AUCHAN_LEGAL_ENTITY_ID,
                    )
                )
                link_exists = res_link.scalar_one_or_none()

                if not link_exists:
                    new_link = DocSourcesSitesLink(
                        doc_source_id=DOC_SOURCE_ID,
                        site_id=site_obj.id,
                        gln_id=gln_obj.id,
                        auchan_legal_entity_id=AUCHAN_LEGAL_ENTITY_ID,
                    )
                    session.add(new_link)

                if index % 10 == 0:
                    print(f"Оброблено {index} рядків...")

            await session.commit()
            print("Міграція успішно завершена!")

        except Exception as e:
            await session.rollback()
            print(f"Сталася помилка: {e}")
            raise


if __name__ == "__main__":
    asyncio.run(migrate_auchan_gln_data("backend/utils/base/Список GLN.xlsx"))
