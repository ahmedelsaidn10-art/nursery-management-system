"""Child records, classroom placement, and capacity business rules."""

from datetime import date

from flask import current_app

from app.core.permissions import current_user, has_role
from app.core.responses import error_response, success_response
from app.extensions import db
from app.features.children import repository
from app.features.children.models import Child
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


def _child_payload(child):
    return {
        "id": child.id,
        "name": child.name,
        "birthDate": child.birth_date.isoformat(),
        "gender": child.gender,
        "guardianName": child.guardian_name,
        "classroomId": child.classroom_id,
        "classroomName": child.classroom.name,
        "joinDate": child.join_date.isoformat(),
    }


def _parse_date(value):
    if not isinstance(value, str):
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def _fields(data):
    errors = {}
    name = data.get("name")
    guardian_name = data.get("guardianName", data.get("guardian_name"))
    name = name.strip() if isinstance(name, str) else ""
    guardian_name = guardian_name.strip() if isinstance(guardian_name, str) else ""
    gender = data.get("gender")

    if not 2 <= len(name) <= 120:
        errors["name"] = "Enter a name between 2 and 120 characters."
    if not 2 <= len(guardian_name) <= 120:
        errors["guardianName"] = "Enter a guardian name between 2 and 120 characters."
    if not isinstance(gender, str) or gender not in {"ذكر", "أنثى"}:
        errors["gender"] = "Select a valid gender."

    birth_date = _parse_date(data.get("birthDate", data.get("birth_date")))
    join_date = _parse_date(data.get("joinDate", data.get("join_date")))
    if not birth_date or birth_date > date.today():
        errors["birthDate"] = "Enter a valid birth date that is not in the future."
    if not join_date or join_date > date.today():
        errors["joinDate"] = "Enter a valid join date that is not in the future."
    if birth_date and join_date and join_date < birth_date:
        errors["joinDate"] = "Join date cannot be earlier than birth date."

    raw_classroom_id = data.get("classroomId", data.get("classroom_id"))
    if isinstance(raw_classroom_id, bool):
        raw_classroom_id = None
    try:
        classroom_id = int(raw_classroom_id)
        if str(classroom_id) != str(raw_classroom_id).strip():
            raise ValueError
    except (TypeError, ValueError):
        classroom_id = None
    classroom = repository.find_classroom(classroom_id) if classroom_id is not None else None
    if not classroom:
        errors["classroomId"] = "Select an existing class."

    return {
        "name": name,
        "birth_date": birth_date,
        "gender": gender,
        "guardian_name": guardian_name,
        "classroom_id": classroom_id,
        "join_date": join_date,
    }, errors, classroom


def _list_filters(params, user, classroom_ids):
    raw_classroom_id = params.get("classroomId")
    classroom_id = None
    if raw_classroom_id not in (None, "", "all"):
        try:
            classroom_id = int(raw_classroom_id)
            if str(classroom_id) != str(raw_classroom_id).strip():
                raise ValueError
        except (TypeError, ValueError):
            return None, None, None, error_response("classroomId must be a valid class id.", 400)
        if not repository.find_classroom(classroom_id):
            return None, None, None, error_response("Class not found.", 404)
        if user.role == "Teacher" and classroom_id not in classroom_ids:
            return None, None, None, error_response("You can only view children in your assigned classes.", 403)
    gender = params.get("gender")
    if gender in (None, "", "all"):
        gender = None
    elif gender not in {"ذكر", "أنثى"}:
        return None, None, None, error_response("gender must be a valid value.", 400)
    search = params.get("q", "").strip()
    if len(search) > 120:
        return None, None, None, error_response("q must be 120 characters or fewer.", 400)
    return classroom_id, gender, search, None


def list_children(params=None):
    user, denied = _authorize("Admin", "Employee", "Teacher")
    if denied:
        return denied
    classroom_ids = _teacher_classroom_ids(user) if user.role == "Teacher" else None
    if user.role == "Teacher" and classroom_ids is None:
        return error_response("No teacher profile is linked to this account.", 404)
    classroom_id, gender, search, invalid = _list_filters(params or {}, user, classroom_ids)
    if invalid:
        return invalid
    children = repository.list_children(classroom_ids, classroom_id, gender, search)
    return success_response("Children loaded.", {"children": [_child_payload(item) for item in children]})


def get_child(child_id):
    user, denied = _authorize("Admin", "Employee", "Teacher")
    if denied:
        return denied
    child = repository.find_child(child_id)
    if not child:
        return error_response("Child not found.", 404)
    if user.role == "Teacher":
        classroom_ids = _teacher_classroom_ids(user)
        if classroom_ids is None:
            return error_response("No teacher profile is linked to this account.", 404)
        if child.classroom_id not in classroom_ids:
            return error_response("Child not found.", 404)
    return success_response("Child loaded.", {"child": _child_payload(child)})


def create_child(data):
    user, denied = _authorize("Admin", "Employee")
    if denied:
        return denied
    fields, errors, classroom = _fields(data)
    raw_note = data.get("note", "")
    note_text = raw_note.strip() if isinstance(raw_note, str) else ""
    if raw_note not in (None, "") and not isinstance(raw_note, str):
        errors["note"] = "Note must be text."
    elif note_text and not 2 <= len(note_text) <= 1000:
        errors["note"] = "Note must be between 2 and 1000 characters."
    if classroom and repository.count_classroom_children(classroom.id) >= classroom.capacity:
        errors["classroomId"] = "This class has reached its capacity."
    if errors:
        return error_response("Review the submitted child details.", 400, errors)
    child = Child(**fields)
    db.session.add(child)
    try:
        if note_text:
            db.session.flush()
            db.session.add(ChildNote(child_id=child.id, author_id=user.id, text=note_text))
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not create child")
        return error_response("Could not save the child. Check the child and class details, then try again.", 409)
    return success_response("Child created.", {"child": _child_payload(child)}, 201)


def update_child(child_id, data):
    user, denied = _authorize("Admin", "Employee")
    if denied:
        return denied
    child = repository.find_child(child_id)
    if not child:
        return error_response("Child not found.", 404)
    fields, errors, classroom = _fields(data)
    raw_note = data.get("note", "")
    note_text = raw_note.strip() if isinstance(raw_note, str) else ""
    if raw_note not in (None, "") and not isinstance(raw_note, str):
        errors["note"] = "Note must be text."
    elif note_text and not 2 <= len(note_text) <= 1000:
        errors["note"] = "Note must be between 2 and 1000 characters."
    if classroom and repository.count_classroom_children(classroom.id, exclude_child_id=child.id) >= classroom.capacity:
        errors["classroomId"] = "This class has reached its capacity."
    if errors:
        return error_response("Review the submitted child details.", 400, errors)
    for field, value in fields.items():
        setattr(child, field, value)
    if note_text:
        db.session.add(ChildNote(child_id=child.id, author_id=user.id, text=note_text))
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not update child")
        return error_response("Could not save child changes. Check the child and class details.", 409)
    return success_response("Child updated.", {"child": _child_payload(child)})


def delete_child(child_id):
    _, denied = _authorize("Admin", "Employee")
    if denied:
        return denied
    child = repository.find_child(child_id)
    if not child:
        return error_response("Child not found.", 404)
    try:
        repository.delete_child_with_history(child)
    except Exception:
        current_app.logger.exception("Could not delete child and related history")
        return error_response("Could not delete the child and related records.", 409)
    return success_response("Child and related attendance and notes deleted.", {"id": child_id})
