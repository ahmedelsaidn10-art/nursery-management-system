"""Shared request authentication and role authorization helpers."""

from flask import current_app, request

from app.core.security import decode_access_token
from app.features.auth.models import User


def current_user():
    token = request.cookies.get(current_app.config["AUTH_COOKIE_NAME"])
    payload = decode_access_token(token)
    if not payload:
        return None
    try:
        user_id = int(payload["sub"])
    except (KeyError, TypeError, ValueError):
        return None
    user = User.query.get(user_id)
    return user if user and user.is_active else None


def has_role(user, *roles):
    return bool(user and user.role in roles)
