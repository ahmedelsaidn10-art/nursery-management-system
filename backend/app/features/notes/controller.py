"""Translate child-note HTTP requests into service calls."""

from flask import request

from app.core.responses import error_response
from app.features.notes import service


def list_child_notes_request():
    return service.list_child_notes(request.args)


def create_child_note_request(child_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.create_child_note(child_id, data)
