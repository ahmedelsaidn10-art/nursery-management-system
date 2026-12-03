"""Translate teacher HTTP requests into service calls."""

from flask import request

from app.core.responses import error_response
from app.features.teachers import service


def list_teachers_request():
    return service.list_teachers_request()


def my_teacher_request():
    return service.my_teacher_request()


def create_teacher_request():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.create_teacher(data)


def update_teacher_request(teacher_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.update_teacher(teacher_id, data)


def save_teacher_account_request(teacher_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.save_teacher_account(teacher_id, data)


def deactivate_teacher_account_request(teacher_id):
    return service.deactivate_teacher_account(teacher_id)


def delete_teacher_request(teacher_id):
    return service.delete_teacher(teacher_id)
