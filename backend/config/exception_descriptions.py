from pydantic import BaseModel


class GeneralExceptionDescription(BaseModel):
    exist: str = "Запис вже існує"
    not_exist: str = "Відсутні дані"
    no_comment: str = "Коментар не може бути пустим рядком"
    create_error: str = "Неможливо створити запис з такими даними"
    update_error: str = "Неможливо оновити запис з такими даними"
    delete: str = "Запис видалено"


class ServerExceptionDescription(BaseModel):
    internal_server_error: str = "Внутрішня помилка сервера"
    service_unavailable: str = "Сервіс недоступний"


class ClientExceptionDescription(BaseModel):
    exist: str = "Користувач з такою назвою (username) вже існує"
    user_not_found: str = "Користувача не знайдено"
    unauthorized: str = "Невірний логін чи пароль"
    not_unauthorized: str = "Необхідна повторна автентифікація"
    forbidden: str = "Доступ заборонено"
