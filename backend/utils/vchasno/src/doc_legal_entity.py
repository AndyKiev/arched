import asyncio
import csv
import time

from loguru import logger
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from backend.database import db_helper
from backend.models import Doc, LegalEntity


async def save_data(db_helper):
    counter = 0

    async with db_helper.session_factory() as session:

        result = await session.execute(select(Doc).where(~Doc.legal_entities.any()))

        doc_data = {item[0].id: item[0] for item in query.all()}

        query = await session.execute(select(LegalEntity))
        legal_data = {item[0].id: item[0] for item in query.all()}

        data = []

        with open("DOC_LEGAL_ENTITIES.csv", newline="", encoding="utf-8") as file:
            reader = csv.reader(file)
            for row in reader:
                data.append(row)

        # counter = 0
        for row in data:

            doc = doc_data.get(int(row[2]))

            if not doc:
                print("not found doc with id", int(row[2]))
                continue

            legal = legal_data.get(int(row[0]))

            if not legal:
                print("not found legal with id", int(row[0]))
                continue

            doc.legal_entities.append(legal)

            print("add data", row)

            # if counter > 5:
            #     break
            #
            # counter += 1

        await session.commit()

        x = 1


async def main():
    start = time.perf_counter()
    counter = await save_data(db_helper)

    elapsed = time.perf_counter() - start
    logger.info(f"Elapsed: add {counter} {elapsed:.6f} sec")


if __name__ == "__main__":
    asyncio.run(main())
