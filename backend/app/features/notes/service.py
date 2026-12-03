"""Child-note access and teacher classroom-scope rules."""

from flask import current_app

from app.core.permissions import current_user, has_role
from app.core.responses import error_response, success_response
from app.extensions import db
from app.features.children import repository
from app.features.notes.models import ChildNote


def _authorize(*roles):
    user = current_user()
    if not user:
        return None, error_response("Sign in to continue.", 401)
    if not has_role(user, *roles):
        return None, error_response("You do not have permission to perform this action.", 403)
    return user, None


def _teacher_classroom_ids(user):
    if not user.teacher_id or not user.teacher:
        return None
    return [room.id for room in user.teacher.classrooms]


def list_child_notes(params=None):
    user, denied = _authorize("Admin", "Employee", "Teacher")
    if denied:
        return denied
    classroom_ids = _teacher_classroom_ids(user) if user.role == "Teacher" else None
    if user.role == "Teacher" and classroom_ids is None:
        return error_response("No teacher profile is linked to this account.", 404)
    classroom_id = None
    raw_classroom_id = (params or {}).get("classroomId")
    if raw_classroom_id not in (None, "", "all"):
        try:
            classroom_id = int(raw_classroom_id)
            if str(classroom_id) != str(raw_classroom_id).strip():
                raise ValueError
        except (TypeError, ValueError):
            return error_response("classroomId must be a valid class id.", 400)
        if not repository.find_classroom(classroom_id):
            return error_response("Class not found.", 404)
        if user.role == "Teacher" and classroom_id not in classroom_ids:
            return error_response("You can only view notes in your assigned classes.", 403)
    notes = []
    for note in repository.list_notes(classroom_ids, classroom_id):
        notes.append({
            "id": note.id,
            "childId": note.child_id,
            "text": note.text,
            "author": note.author.name if note.author else "حساب محذوف",
            "createdAt": note.created_at.isoformat() if note.created_at else None,
        })
    return success_response("Child notes loaded.", {"notes": notes})


def create_child_note(child_id, data):
    user, denied = _authorize("Teacher")
    if denied:
        return denied
    child = repository.find_child(child_id)
    if not child:
        return error_response("Child not found.", 404)
    classroom_ids = _teacher_classroom_ids(user)
    if classroom_ids is None:
        return error_response("No teacher profile is linked to this account.", 404)
    if child.classroom_id not in classroom_ids:
        return error_response("You can only add notes for children in your assigned classes.", 403)
    text = data.get("text")
    text = text.strip() if isinstance(text, str) else ""
    if not 2 <= len(text) <= 1000:
        return error_response("Note must be between 2 and 1000 characters.", 400, {"text": "Invalid note length."})
    note = ChildNote(child_id=child.id, author_id=user.id, text=text)
    db.session.add(note)
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not create child note")
        return error_response("Could not save the note. Try again.", 409)
    return success_response("Child note created.", {"note": {
        "id": note.id,
        "text": note.text,
        "author": user.name,
        "createdAt": note.created_at.isoformat() if note.created_at else None,
    }}, 201)
