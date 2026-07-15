import asyncio

from .src.information import main as info
from .src.downloader import main as download
from .src.reports import main as reports
from .src.reports_downloader import main as reports_download
from .src.comment import main as comment_main

from backend.config.config import settings


async def main():
    request_creds = {
        "host": settings.medoc.url,
        "save_dir": settings.file_storage.path,
    }

    await info(request_creds)
    await download(request_creds)
    await reports(request_creds)

    await reports_download(request_creds, 2025, 11)

    await comment_main(request_creds)


if __name__ == "__main__":

    asyncio.run(main())
