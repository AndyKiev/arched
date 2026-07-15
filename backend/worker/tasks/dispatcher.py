from ..celery_app import app
from .task_edin import task_edin_daily_sync
from .task_vchasno import task_vchasno_daily_sync
from .task_medoc import task_medoc_daily_sync
from backend.config.logger import Logger


@app.task(name="sync_data")
def sync_data():
    logger = Logger("SERVICES_DISPATCHER").get_logger()
    logger.info("Початок масової синхронізації сервісів")

    try:
        logger.info("Відправка таски: EDIN")
        task_edin_daily_sync.delay()

        logger.info("Відправка таски: VCHASNO")
        task_vchasno_daily_sync.delay()

        logger.info("Відправка таски: MEDOC")
        task_medoc_daily_sync.delay()

        logger.info("✅ Усі команди успішно додані в чергу")
    except Exception as e:
        logger.error(f"помилка при розподілі тасок: {e}")
        raise
