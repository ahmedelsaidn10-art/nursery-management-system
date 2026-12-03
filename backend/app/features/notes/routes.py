"""Child-note Blueprint routes."""

from flask import Blueprint

from app.features.notes.controller import create_child_note_request, list_child_notes_request


notes_bp = Blueprint("notes", __name__, url_prefix="/api/v1/child-notes")
child_notes_bp = Blueprint("child_notes", __name__, url_prefix="/api/v1/children")


@notes_bp.get("")
def list_child_notes_route():
    return list_child_notes_request()


@child_notes_bp.post("/<int:child_id>/notes")
def create_child_note_route(child_id):
    return create_child_note_request(child_id)
