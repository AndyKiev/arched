import logging
import time

from backend.config.logger import Logger
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware


logger = Logger("HTTP").get_logger()

if logger.handlers:
    for handler in logger.handlers:
        handler.setFormatter(
            logging.Formatter("%(asctime)s - %(levelname)s - %(message)s")
        )


class LoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # Log request details
        client_ip = request.client.host
        method = request.method
        url = request.url.path

        start_time = time.perf_counter()
        try:
            logger.info(f"Request: {method} {url} from {client_ip}")
            # Process the request
            response = await call_next(request)

            # Log response details
            process_time = (time.perf_counter() - start_time) * 1000
            status_code = response.status_code

            log_msg = f"Response: {method} {url} returned {status_code} to {client_ip} | Time: {process_time:.2f}ms"

            if status_code >= 500:
                logger.error(log_msg)
            elif status_code >= 400:
                logger.warning(log_msg)
            else:
                logger.info(log_msg)

            return response

        except Exception as e:
            process_time = (time.perf_counter() - start_time) * 1000
            logger.critical(
                f"Crush server: {method} {url} from {client_ip} | Error: {str(e)} | Time: {process_time:.2f}ms",
                exc_info=True,
            )
            raise e
