"""Shared password hashing, cookie-session, and request-authentication helpers."""

from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

import jwt
from flask import current_app, request
from werkzeug.security import check_password_hash, generate_password_hash


def hash_password(password):
    return generate_password_hash(password)


def verify_password(password_hash, password):
    try:
        return check_password_hash(password_hash, password)
    except (AttributeError, TypeError, ValueError):
        return False


def create_access_token(user_id):
    secret = current_app.config.get("JWT_SECRET_KEY")
    if not secret:
        raise RuntimeError("JWT_SECRET_KEY is not configured.")

    now = datetime.now(timezone.utc)
    expires = now + timedelta(seconds=current_app.config["AUTH_COOKIE_MAX_AGE_SECONDS"])
    return jwt.encode(
        {"sub": str(user_id), "iat": now, "exp": expires, "type": "access"},
        secret,
        algorithm="HS256",
    )


def decode_access_token(token):
    secret = current_app.config.get("JWT_SECRET_KEY")
    if not secret or not token:
        return None
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=["HS256"],
            options={"require": ["sub", "iat", "exp", "type"]},
        )
    except jwt.InvalidTokenError:
        return None
    return payload if payload.get("type") == "access" else None


def set_auth_cookie(response, token, persistent=False):
    response.set_cookie(
        current_app.config["AUTH_COOKIE_NAME"],
        token,
        max_age=current_app.config["AUTH_COOKIE_MAX_AGE_SECONDS"] if persistent else None,
        httponly=current_app.config["AUTH_COOKIE_HTTPONLY"],
        secure=current_app.config["AUTH_COOKIE_SECURE"],
        samesite=current_app.config["AUTH_COOKIE_SAMESITE"],
        path="/",
    )
    return response


def clear_auth_cookie(response):
    response.delete_cookie(
        current_app.config["AUTH_COOKIE_NAME"],
        httponly=current_app.config["AUTH_COOKIE_HTTPONLY"],
        secure=current_app.config["AUTH_COOKIE_SECURE"],
        samesite=current_app.config["AUTH_COOKIE_SAMESITE"],
        path="/",
    )
    return response


def has_trusted_origin():
    origin = request.headers.get("Origin")
    if not origin:
        referer = request.headers.get("Referer")
        if referer:
            parsed = urlsplit(referer)
            if parsed.scheme and parsed.netloc:
                origin = f"{parsed.scheme}://{parsed.netloc}"
    return origin in current_app.config["FRONTEND_ORIGINS"]
