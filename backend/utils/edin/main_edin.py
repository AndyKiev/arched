import asyncio

from .src.information import main as info
from .src.download import main as download
from backend.config.config import settings


async def main():
    user_creds = {
        "user": settings.edin.login,
        "password": settings.edin.password,
        # "proxy_login": settings.vchasno.login,
        # "proxy_password": settings.vchasno.password,
    }

    request_creds = {
        "host": settings.edin.url,
        "save_dir": settings.file_storage.path,
    }

    await info(user_creds, request_creds)
    await download(user_creds, request_creds)


if __name__ == "__main__":
    asyncio.run(main())
