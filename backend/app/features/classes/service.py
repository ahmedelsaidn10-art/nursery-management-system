"""Classroom business rules, teacher assignment, and capacity management."""

from flask import current_app

from app.core.permissions import current_user, has_role
from app.core.responses import error_response, success_response
from app.extensions import db
from app.features.classes import repository
from app.features.classes.models import Classroom
from app.features.teachers.models import Teacher


def _class_payload(room):
    return {
        "id": room.id,
        "name": room.name,
        "stage": room.stage,
        "teacherId": room.teacher_id,
        "teacherName": room.teacher.name,
        "capacity": room.capacity,
        "description": room.description or "",
        "enrolledCount": repository.find_child_count(room.id),
    }


def _authorize(*roles):
    user = current_user()
    if not user:
        return None, error_response("Sign in to continue.", 401)
    if not has_role(user, *roles):
        return None, error_response("You do not have permission to perform this action.", 403)
    return user, None


def _fields(data, current_teacher_id=None):
    errors = {}
    name = data.get("name")
    stage = data.get("stage")
    description = data.get("description", "")
    if not isinstance(name, str):
        name = ""
    if not isinstance(stage, str):
        stage = ""
    if len(name.strip()) < 2 or len(name.strip()) > 100:
        errors["name"] = "Enter a class name between 2 and 100 characters."
    if len(stage.strip()) < 2 or len(stage.strip()) > 80:
        errors["stage"] = "Enter an age stage between 2 and 80 characters."
    if not isinstance(description, str) or len(description.strip()) > 300:
        errors["description"] = "Description must be 300 characters or fewer."
        description = ""

    teacher_id = data.get("teacherId", data.get("teacher_id"))
    if isinstance(teacher_id, bool):
        teacher_id = None
    try:
        teacher_id = int(teacher_id)
    except (TypeError, ValueError):
        teacher_id = None
    teacher = db.session.get(Teacher, teacher_id) if teacher_id is not None else None
    if not teacher:
        errors["teacherId"] = "Select an existing teacher."
    elif teacher.id != current_teacher_id and (not teacher.user or not teacher.user.is_active):
        errors["teacherId"] = "Select a teacher with an active login account."

    raw_capacity = data.get("capacity")
    try:
        capacity = int(raw_capacity)
        if isinstance(raw_capacity, float) and not raw_capacity.is_integer():
            raise ValueError
        if isinstance(raw_capacity, str) and str(capacity) != raw_capacity.strip():
            raise ValueError
        if not 1 <= capacity <= 200:
            raise ValueError
    except (TypeError, ValueError):
        capacity = None
        errors["capacity"] = "Capacity must be a whole number from 1 to 200."

    return {
        "name": name.strip(),
        "stage": stage.strip(),
        "teacher_id": teacher_id,
        "capacity": capacity,
        "description": description.strip() or None,
    }, errors


def list_classes_request():
    user, denied = _authorize("Admin", "Employee", "Teacher")
    if denied:
        return denied
    if user.role == "Teacher":
        if not user.teacher_id:
            return error_response("No teacher profile is linked to this account.", 404)
        rooms = repository.list_classes(teacher_id=user.teacher_id)
    else:
        rooms = repository.list_classes()
    return success_response("Classes loaded.", {"classes": [_class_payload(room) for room in rooms]})


def create_class(data):
    _, denied = _authorize("Admin")
    if denied:
        return denied
    fields, errors = _fields(data)
    if errors:
        return error_response("Review the submitted class details.", 400, errors)
    if repository.find_class_by_name(fields["name"]):
        return error_response("A class with this name already exists.", 409, {"name": "Already in use."})
    room = Classroom(**fields)
    db.session.add(room)
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not create classroom")
        return error_response("Could not save the class. Check the class name and teacher, then try again.", 409)
    return success_response("Class created.", {"class": _class_payload(room)}, 201)


def update_class(class_id, data):
    _, denied = _authorize("Admin")
    if denied:
        return denied
    room = repository.find_class(class_id)
    if not room:
        return error_response("Class not found.", 404)
    fields, errors = _fields(data, current_teacher_id=room.teacher_id)
    if errors:
        return error_response("Review the submitted class details.", 400, errors)
    if repository.find_class_by_name(fields["name"], room.id):
        return error_response("A class with this name already exists.", 409, {"name": "Already in use."})
    enrolled_count = repository.find_child_count(room.id)
    if fields["capacity"] < enrolled_count:
        return error_response(
            "Capacity cannot be lower than the number of children currently enrolled.",
            409,
            {"capacity": f"At least {enrolled_count} places are required."},
        )
    for field, value in fields.items():
        setattr(room, field, value)
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not update classroom")
        return error_response("Could not save class changes. Check the class name and teacher.", 409)
    return success_response("Class updated.", {"class": _class_payload(room)})


def delete_class(class_id):
    _, denied = _authorize("Admin")
    if denied:
        return denied
    room = repository.find_class(class_id)
    if not room:
        return error_response("Class not found.", 404)
    children = repository.find_child_count(room.id)
    if children:
        return error_response(
            f"Move the {children} enrolled child or children to another class before deleting this class.", 409
        )
    attendance = repository.find_attendance_count(room.id)
    if attendance:
        return error_response(
            "This class has attendance history. Preserve the history and keep the class record.", 409
        )
    class_id_value = room.id
    db.session.delete(room)
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not delete classroom")
        return error_response("Could not delete the class because related records still exist.", 409)
    return success_response("Class deleted.", {"id": class_id_value})
