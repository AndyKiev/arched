from backend.database import db_helper


async def run_with_db_cleanup(coro):
    try:
        await coro
    finally:
        await db_helper.dispose()
