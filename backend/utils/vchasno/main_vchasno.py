import asyncio

from .src.dowloader import main as download
from .src.information import main as info
from .src.update_information import main as update_information
from .src.comment import main as get_comments
from backend.config.config import settings

# from .src.get_internal_docs import main as get_internal


async def main():
    u_creds = {
        "user": settings.vchasno.login,
        "password": settings.vchasno.password,
    }

    r_creds = {
        "host": settings.vchasno.url,
        "limit": 200,
        "connect_timeout": 15,
        "read_timeout": 120,
        "sleep_between_pages": 0.5,
        "save": settings.file_storage.path,
    }

    await info(u_creds, r_creds)
    await update_information(r_creds, u_creds)
    await get_comments(u_creds, r_creds)
    await download(u_creds, r_creds)


if __name__ == "__main__":
    asyncio.run(main())
