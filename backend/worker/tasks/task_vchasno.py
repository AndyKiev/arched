import asyncio
from celery import shared_task
from backend.utils.base.async_runner import run_with_db_cleanup
from backend.utils.vchasno.main_vchasno import main as vchasno_pipeline
from backend.config.logger import Logger


@shared_task(
    name="task_vchasno_sync",
    bind=True,
    autoretry_for=(Exception,),
    retry_kwargs={"max_retries": 5},
    retry_backoff=True,
    retry_backoff_max=600,
)
def task_vchasno_daily_sync(self):
    logger = Logger("TASK_VCHASNO").get_logger()
    logger.info("▶ Запуск пайплайну Вчасно")
    try:
        asyncio.run(run_with_db_cleanup(vchasno_pipeline()))
        logger.info("✅ Пайплайн Вчасно завершено")
    except Exception as e:
        logger.error(f"❌ Помилка в тасці Вчасно: {e}")
        raise self.retry(exc=e)
