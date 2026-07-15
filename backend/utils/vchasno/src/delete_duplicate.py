import asyncio
from sqlalchemy import select
from backend.database import db_helper
from backend.models.documents import DocDirection


async def remove(db_helper):

    async with db_helper.session_factory() as session:
        query = await session.execute(select(DocDirection).order_by(DocDirection.id))
        lst = []
        for q in query.all():
            x = 1
            if q[0].doc_id not in lst:
                lst.append(q[0].doc_id)
            else:
                session.delete(q[0])
                session.commit()

    return


asyncio.run(remove(db_helper))
