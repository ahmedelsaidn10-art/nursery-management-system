"""Authentication Blueprint routes: login, current session, and logout."""

from flask import Blueprint

from app.features.auth.controller import (
    current_user_request,
    login_request,
    logout_request,
    register_admin_request,
)


auth_bp = Blueprint("auth", __name__, url_prefix="/api/v1/auth")


@auth_bp.post("/login")
def login_route():
    return login_request()


@auth_bp.post("/register-admin")
def register_admin_route():
    return register_admin_request()


@auth_bp.get("/me")
def current_user_route():
    return current_user_request()


@auth_bp.post("/logout")
def logout_route():
    return logout_request()
