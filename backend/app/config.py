import os
from pathlib import Path

from sqlalchemy.engine import URL


def _frontend_origins():
    value = os.getenv("FRONTEND_ORIGINS", "http://localhost:5173")
    return [origin.strip() for origin in value.split(",") if origin.strip()]


def _database_url():
    required = ("DB_HOST", "DB_USER", "DB_NAME")
    if not all(os.getenv(name) for name in required) or "DB_PASSWORD" not in os.environ:
        return None

    return URL.create(
        drivername="mysql+mysqlconnector",
        username=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        host=os.environ["DB_HOST"],
        port=int(os.getenv("DB_PORT", "3306")),
        database=os.environ["DB_NAME"],
    )


class Config:
    JSON_AS_ASCII = False
    FRONTEND_ORIGINS = _frontend_origins()
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
    ADMIN_BOOTSTRAP_CODE = os.getenv("ADMIN_BOOTSTRAP_CODE", "")
    PROXY_FIX_X_FOR = int(os.getenv("PROXY_FIX_X_FOR", "0"))
    AUTH_COOKIE_NAME = os.getenv("AUTH_COOKIE_NAME", "nursery_access")
    AUTH_COOKIE_SECURE = os.getenv("AUTH_COOKIE_SECURE", "false").lower() == "true"
    AUTH_COOKIE_HTTPONLY = True
    AUTH_COOKIE_SAMESITE = os.getenv("AUTH_COOKIE_SAMESITE", "Lax").capitalize()
    AUTH_COOKIE_MAX_AGE_SECONDS = int(os.getenv("AUTH_COOKIE_MAX_AGE_SECONDS", str(8 * 60 * 60)))
    SQLALCHEMY_DATABASE_URI = _database_url()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    _tidb_ca = os.getenv("DB_SSL_CA") or str(
        Path(__file__).resolve().parent.parent / "certs" / "isrgrootx1.pem"
    )
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 300,
        "pool_size": 1,
        "max_overflow": 0,
        "connect_args": (
            {
                "ssl_verify_cert": True,
                "ssl_verify_identity": True,
                "ssl_ca": _tidb_ca,
            }
            if os.getenv("DB_SSL_VERIFY", "false").lower() == "true"
            else {}
        ),
    }
