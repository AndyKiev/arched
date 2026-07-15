from functools import wraps
from typing import Callable, List

from fastapi import Form, HTTPException, Request, status
from jwt import PyJWTError
from ldap3.core.exceptions import LDAPBindError, LDAPSessionTerminatedByServerError
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from backend.auth import authenticate_ldap
from backend.auth.strategies import decode_jwt
from backend.config import settings
from backend.database import db_helper
from backend.models import User as UserModel
from backend.schemas.users import UserLoginBase


async def validate_auth_user(
    username: str = Form(),
    password: str = Form(),
) -> dict:

    username = username.upper()

    # testing access
    if username.endswith("0000"):
        ldap_user = 1

    else:

        try:
            ldap_user = authenticate_ldap(username=username, password=password)
        except LDAPBindError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=settings.exc_desc.client.not_unauthorized,
            )
        except LDAPSessionTerminatedByServerError:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=settings.exc_desc.server.internal_server_error,
            )

    async with db_helper.session_factory() as session:
        result = await session.execute(
            select(UserModel)
            .options(selectinload(UserModel.user_access_groups))
            .where(UserModel.username == username)
        )
        db_user = result.scalar_one_or_none()

        if not db_user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=settings.exc_desc.client.user_not_found,
            )

    if ldap_user and db_user:

        user = {
            "username": db_user.username,
            "full_name": db_user.full_name,
            "group": [u.access_group.name for u in db_user.user_access_groups],
            "id": db_user.id,
            "email": db_user.email,
        }
        return user


async def current_user_by_token(
    request: Request,
) -> UserLoginBase:
    access_token = request.cookies.get("access_token")
    if not access_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=settings.exc_desc.client.not_unauthorized,
        )
    try:
        user_data = decode_jwt(access_token)
        user = UserLoginBase(
            username=user_data["username"],
            full_name=user_data["full_name"],
            email=user_data["email"],
            group=user_data["group"],
            id=user_data["id"],
        )

        request.state.user = user
        return user
    except PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=settings.exc_desc.client.not_unauthorized,
        )


def require_groups(required_groups: List[str], message: str = None):
    def decorator(func: Callable):
        @wraps(func)
        async def wrapper(request: Request, *args, **kwargs):
            user = await current_user_by_token(request)
            r_groups = [item for tup in required_groups for item in tup]
            if not any(group in r_groups for group in user.group):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=message if message else settings.exc_desc.client.forbidden,
                )

            return await func(request, *args, **kwargs)

        return wrapper

    return decorator
