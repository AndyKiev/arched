import logging
from logging.handlers import TimedRotatingFileHandler
import os
from datetime import datetime, timezone
import inspect
from zoneinfo import ZoneInfo

from backend.config import settings


class Logger:
    def __init__(self, module_name):
        caller_frame = inspect.stack()[1]

        self.module_name = module_name
        self.log_dir = os.path.join(self.caller_dir(caller_frame), "log")
        self.log_filename = (
            f"{datetime.now(ZoneInfo('Europe/Kyiv')).strftime('%Y-%m-%d')}.log"
        )
        self.logger = logging.getLogger(self.module_name)
        self.logger.setLevel(logging.INFO)
        if not self.logger.handlers:
            self._setup_handler()

    def _setup_handler(self):
        os.makedirs(self.log_dir, exist_ok=True)
        log_file_path = os.path.join(self.log_dir, self.log_filename)
        handler = TimedRotatingFileHandler(
            filename=log_file_path,
            when="midnight",
            interval=1,
            backupCount=5,
            encoding="utf-8",
        )

        formatter = logging.Formatter(
            "%(asctime)s - %(module)s - %(funcName)s - %(levelname)s - %(message)s"
        )
        formatter.converter = self.convert_to_kyiv_time
        handler.setFormatter(formatter)
        self.logger.addHandler(handler)

        if settings.log_config.debug:
            console_handler = logging.StreamHandler()
            console_handler.setFormatter(formatter)
            self.logger.addHandler(console_handler)

    @staticmethod
    def caller_dir(caller_frame: inspect.FrameInfo):
        caller_module = inspect.getmodule(caller_frame[0])
        caller_file_path = os.path.abspath(caller_module.__file__)
        caller_dir = os.path.dirname(caller_file_path)
        return caller_dir

    @staticmethod
    def convert_to_kyiv_time(timestamp):
        kyiv_tz = ZoneInfo("Europe/Kyiv")
        utc_dt = datetime.fromtimestamp(timestamp, tz=timezone.utc)
        kyiv_dt = utc_dt.astimezone(kyiv_tz)
        return kyiv_dt.timetuple()

    def get_logger(self):
        return self.logger
