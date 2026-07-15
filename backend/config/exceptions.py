from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict
from backend.config import settings


class BaseAppException(Exception):
    status_code: int
    description: str


class ExistException(HTTPException):
    def __init__(self, status_code: int = 209):
        self.status_code = status_code
        self.detail = settings.exc_desc.general.exist


class ValidationException(HTTPException):
    def __init__(self, status_code: int = 422):
        self.status_code = status_code
        self.detail = settings.exc_desc.general.no_comment


class CreateException(HTTPException):
    def __init__(self, status_code: int = 422):
        self.status_code = status_code
        self.detail = settings.exc_desc.general.create_error


class UpdateException(HTTPException):
    def __init__(self, status_code: int = 409):
        self.status_code = status_code
        self.detail = settings.exc_desc.general.update_error


class DataBaseException(BaseModel):
    exist_exp: ExistException = ExistException()
    valid_exp: ValidationException = ValidationException()
    create_exp: CreateException = CreateException()
    update_exp: UpdateException = UpdateException()

    model_config = ConfigDict(arbitrary_types_allowed=True)


db_exception = DataBaseException()
