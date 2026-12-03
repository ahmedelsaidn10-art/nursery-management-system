"""Translate profile HTTP requests into service calls."""

from flask import request

from app.features.profile import service
from app.features.profile import deletion_service


def get_my_profile_request():
    return service.get_my_profile()


def update_my_profile_request():
    data = request.get_json(silent=True)
    return service.update_my_profile(data if isinstance(data, dict) else {})


def delete_my_profile_request():
    data = request.get_json(silent=True)
    return deletion_service.delete_my_admin_account(data if isinstance(data, dict) else {})
