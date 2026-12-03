"""Translate authentication HTTP requests into service calls."""

from flask import request

from app.features.auth import service


def _request_data():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def login_request():
    return service.login(_request_data())


def register_admin_request():
    return service.register_first_admin(_request_data())


def current_user_request():
    return service.current_user()


def logout_request():
    return service.logout()
