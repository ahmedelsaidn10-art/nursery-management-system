"""Translate child HTTP requests into service calls."""

from flask import request

from app.core.responses import error_response
from app.features.children import service


def list_children_request():
    return service.list_children(request.args)


def get_child_request(child_id):
    return service.get_child(child_id)


def create_child_request():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.create_child(data)


def update_child_request(child_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.update_child(child_id, data)


def delete_child_request(child_id):
    return service.delete_child(child_id)
