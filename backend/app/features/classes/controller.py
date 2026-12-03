"""Translate classroom HTTP requests into service calls."""

from flask import request

from app.core.responses import error_response
from app.features.classes import service


def list_classes_request():
    return service.list_classes_request()


def create_class_request():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.create_class(data)


def update_class_request(class_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.update_class(class_id, data)


def delete_class_request(class_id):
    return service.delete_class(class_id)
