import asyncio
from celery import shared_task
from backend.utils.base.async_runner import run_with_db_cleanup
from backend.utils.edin.main_edin import main as edin_pipeline
from backend.config.logger import Logger


@shared_task(
    name="task_edin_sync",
    bind=True,
    autoretry_for=(Exception,),
    retry_kwargs={"max_retries": 5},
    retry_backoff=True,
    retry_backoff_max=600,
)
def task_edin_daily_sync(self):
    logger = Logger("TASK_EDIN").get_logger()
    logger.info("▶ Запуск пайплайну EDIN")
    try:
        asyncio.run(run_with_db_cleanup(edin_pipeline()))
        logger.info("✅ Пайплайн EDIN завершено")
    except Exception as e:
        logger.error(f"❌ Помилка в тасці EDIN: {e}")
        raise self.retry(exc=e)
