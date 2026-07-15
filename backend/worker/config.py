import os

from celery.schedules import crontab
from backend.config.config import settings

broker_url = os.getenv("APP_CONFIG_CELERY_BROKER_URL")
result_backend = os.getenv("APP_CONFIG_CELERY_RESULT_BACKEND")

task_serializer = "json"
accept_content = ["json"]
result_serializer = "json"
timezone = "Europe/Kyiv"
enable_utc = True
task_acks_late = True
worker_prefetch_multiplier = 1

beat_schedule = {
    "all-services-sync": {
        "task": "sync_data",
        "schedule": crontab(
            hour=settings.celery_beat.sync_hour, minute=settings.celery_beat.sync_minute
        ),
    },
}
