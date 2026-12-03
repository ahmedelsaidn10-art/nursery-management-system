"""Translate attendance HTTP requests into service calls."""

from flask import request

from app.core.responses import error_response
from app.features.attendance import service


def list_attendance_request():
    return service.list_attendance(request.args)


def update_attendance_request(child_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.update_attendance(child_id, data)


def mark_present_request():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.mark_present(data)
