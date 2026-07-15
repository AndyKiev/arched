from celery import Celery

app = Celery(
    "worker",
    include=[
        "backend.worker.tasks.dispatcher",
        "backend.worker.tasks.task_edin",
        "backend.worker.tasks.task_vchasno",
        "backend.worker.tasks.task_medoc",
    ],
)

app.config_from_object("backend.worker.config")

if __name__ == "__main__":
    app.start()
