import asyncio
from celery import shared_task
from backend.utils.base.async_runner import run_with_db_cleanup
from backend.utils.medoc.main_medoc import main as medoc_pipeline
from backend.config.logger import Logger


@shared_task(
    name="task_medoc_sync",
    bind=True,
    autoretry_for=(Exception,),
    retry_kwargs={"max_retries": 5},
    retry_backoff=True,
    retry_backoff_max=600,
)
def task_medoc_daily_sync(self):
    logger = Logger("TASK_MEDOC").get_logger()
    logger.info("▶ Запуск пайплайну Medoc")
    try:
        asyncio.run(run_with_db_cleanup(medoc_pipeline()))
        logger.info("✅ Пайплайн Medoc завершено")
    except Exception as e:
        logger.error(f"❌ Помилка в тасці Medoc: {e}")
        raise self.retry(exc=e)
