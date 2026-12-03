"""Teacher business rules, classroom assignments, and account permissions."""

from datetime import date

from flask import current_app
from sqlalchemy import func

from app.core.permissions import current_user, has_role
from app.core.responses import error_response, success_response
from app.core.security import hash_password
from app.extensions import db
from app.features.auth.models import User
from app.features.attendance.models import Attendance
from app.features.notes.models import ChildNote
from app.features.teachers import repository
from app.features.teachers.models import Teacher


def _payload(teacher):
    user = teacher.user
    classrooms = sorted(teacher.classrooms, key=lambda item: item.name.casefold())
    return {
        "id": teacher.id,
        "name": teacher.name,
        "email": teacher.email,
        "hireDate": teacher.hire_date.isoformat(),
        "photoUrl": teacher.photo_url or (user.photo_url if user else None),
        "classrooms": [{"id": room.id, "name": room.name, "stage": room.stage, "capacity": room.capacity}
                       for room in classrooms],
        "classroom": ", ".join(room.name for room in classrooms) or "—",
        "hasAccount": user is not None,
        "accountStatus": "active" if user and user.is_active else "inactive" if user else "none",
        "permissions": {"attendance": bool(user and user.can_mark_attendance)},
    }


def _fields(data):
    errors = {}
    name = data.get("name")
    email = data.get("email")
    hire_date_raw = data.get("hireDate", data.get("hire_date"))
    name = name.strip() if isinstance(name, str) else ""
    email = email.strip().lower() if isinstance(email, str) else ""
    parts = email.rsplit("@", 1)
    if not 2 <= len(name) <= 120:
        errors["name"] = "Enter a name between 2 and 120 characters."
    if len(email) > 254 or len(parts) != 2 or not parts[0] or "." not in parts[1]:
        errors["email"] = "Enter a valid email address."
    try:
        hire_date = date.fromisoformat(hire_date_raw) if isinstance(hire_date_raw, str) else None
        if not hire_date or hire_date > date.today():
            errors["hireDate"] = "Enter a valid hire date that is not in the future."
    except ValueError:
        hire_date = None
        errors["hireDate"] = "Enter a valid hire date (YYYY-MM-DD)."
    photo_url = data.get("photoUrl", data.get("photo_url"))
    if photo_url is not None and (not isinstance(photo_url, str) or len(photo_url) > 500):
        errors["photoUrl"] = "Photo URL must be 500 characters or fewer."
    return {"name": name, "email": email, "hire_date": hire_date,
            "photo_url": photo_url.strip() if isinstance(photo_url, str) and photo_url.strip() else None}, errors


def _authorize(*roles):
    user = current_user()
    if not user:
        return None, error_response("Sign in to continue.", 401)
    if not has_role(user, *roles):
        return None, error_response("You do not have permission to perform this action.", 403)
    return user, None


def _authorize_teacher_management():
    user, denied = _authorize("Admin", "Employee")
    if denied:
        return None, denied
    if user.role == "Employee" and not user.can_manage_teachers:
        return None, error_response("An administrator has not granted you permission to manage teacher records.", 403)
    return user, None


def list_teachers_request():
    _, denied = _authorize("Admin", "Employee")
    if denied:
        return denied
    return success_response("Teachers loaded.", {"teachers": [_payload(item) for item in repository.list_teachers()]})


def my_teacher_request():
    user, denied = _authorize("Teacher")
    if denied:
        return denied
    if not user.teacher:
        return error_response("No teacher profile is linked to this account.", 404)
    return success_response("Teacher profile loaded.", {"teacher": _payload(user.teacher)})


def create_teacher(data):
    user, denied = _authorize_teacher_management()
    if denied:
        return denied
    fields, errors = _fields(data)
    create_account = data.get("createAccount", False)
    password = data.get("password", "")
    if not isinstance(create_account, bool):
        errors["createAccount"] = "Expected true or false."
    if create_account and (not isinstance(password, str) or not 8 <= len(password) <= 128):
        errors["password"] = "Password must be between 8 and 128 characters."
    if create_account and user.role != "Admin":
        errors["createAccount"] = "Only an administrator can create teacher login accounts."
    if not create_account and password:
        errors["password"] = "Password can only be set when creating a login account."
    if errors:
        return error_response("Review the submitted teacher details.", 400, errors)
    if repository.find_teacher_by_email(fields["email"]) or repository.find_user_by_email(fields["email"]):
        return error_response("This email address is already in use.", 409, {"email": "Already in use."})
    teacher = Teacher(**fields)
    db.session.add(teacher)
    try:
        if create_account:
            db.session.flush()
            db.session.add(User(name=teacher.name, email=teacher.email,
                                password_hash=hash_password(password), role="Teacher",
                                is_active=True, photo_url=teacher.photo_url,
                                teacher_id=teacher.id, can_mark_attendance=False))
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not create teacher")
        return error_response("Could not save the teacher. Check that the email is available and try again.", 409)
    return success_response("Teacher created.", {"teacher": _payload(teacher)}, 201)


def update_teacher(teacher_id, data):
    _, denied = _authorize_teacher_management()
    if denied:
        return denied
    teacher = repository.find_teacher(teacher_id)
    if not teacher:
        return error_response("Teacher not found.", 404)
    fields, errors = _fields(data)
    if errors:
        return error_response("Review the submitted teacher details.", 400, errors)
    if repository.find_teacher_by_email(fields["email"], teacher.id):
        return error_response("This email address is already used by another teacher.", 409, {"email": "Already in use."})
    linked_user = teacher.user
    if repository.find_user_by_email(fields["email"], linked_user.id if linked_user else None):
        return error_response("This email address is already used by an account.", 409, {"email": "Already in use."})
    teacher.name, teacher.email, teacher.hire_date = fields["name"], fields["email"], fields["hire_date"]
    teacher.photo_url = fields["photo_url"]
    if linked_user:
        linked_user.name, linked_user.email = teacher.name, teacher.email
        linked_user.photo_url = teacher.photo_url
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not update teacher")
        return error_response("Could not save teacher changes. Check that the email is available.", 409)
    return success_response("Teacher updated.", {"teacher": _payload(teacher)})


def save_teacher_account(teacher_id, data):
    _, denied = _authorize("Admin")
    if denied:
        return denied
    teacher = repository.find_teacher(teacher_id)
    if not teacher:
        return error_response("Teacher not found.", 404)
    enabled = data.get("enabled")
    permissions = data.get("permissions", {})
    attendance = permissions.get("attendance", False) if isinstance(permissions, dict) else None
    if not isinstance(enabled, bool) or not isinstance(attendance, bool):
        return error_response("Account status and permissions must be true or false.", 400)
    linked_user = teacher.user
    password = data.get("password", "")
    if enabled and not linked_user:
        if not isinstance(password, str) or not 8 <= len(password) <= 128:
            return error_response("Set an account password between 8 and 128 characters.", 400,
                                  {"password": "Password is required when creating the account."})
        if repository.find_user_by_email(teacher.email):
            return error_response("This email address is already used by an account.", 409, {"email": "Already in use."})
        linked_user = User(name=teacher.name, email=teacher.email, password_hash=hash_password(password),
                           role="Teacher", is_active=True, photo_url=teacher.photo_url,
                           teacher_id=teacher.id, can_mark_attendance=attendance)
        db.session.add(linked_user)
    elif linked_user:
        linked_user.is_active = enabled
        linked_user.can_mark_attendance = enabled and attendance
        if enabled and password:
            if not isinstance(password, str) or not 8 <= len(password) <= 128:
                return error_response("Password must be between 8 and 128 characters.", 400)
            linked_user.password_hash = hash_password(password)
    elif attendance:
        return error_response("Attendance permission requires an enabled login account.", 400)
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not save teacher account")
        return error_response("Could not save the teacher account. Check that the email is available.", 409)
    return success_response("Teacher account saved.", {"teacher": _payload(teacher)})


def deactivate_teacher_account(teacher_id):
    _, denied = _authorize("Admin")
    if denied:
        return denied
    teacher = repository.find_teacher(teacher_id)
    if not teacher:
        return error_response("Teacher not found.", 404)
    if not teacher.user:
        return error_response("Teacher has no login account.", 404)
    teacher.user.is_active = False
    teacher.user.can_mark_attendance = False
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not deactivate teacher account")
        return error_response("Could not deactivate the teacher account.", 503)
    return success_response("Teacher login disabled.", {"teacher": _payload(teacher)})


def delete_teacher(teacher_id):
    _, denied = _authorize_teacher_management()
    if denied:
        return denied
    teacher = repository.find_teacher(teacher_id)
    if not teacher:
        return error_response("Teacher not found.", 404)
    if teacher.classrooms:
        names = ", ".join(room.name for room in teacher.classrooms)
        return error_response(f"Reassign these classrooms before deleting the teacher: {names}.", 409)
    linked_user = teacher.user
    if linked_user:
        attendance_count = db.session.query(func.count(Attendance.id)).filter_by(marked_by=linked_user.id).scalar()
        notes_count = db.session.query(func.count(ChildNote.id)).filter_by(author_id=linked_user.id).scalar()
        if attendance_count or notes_count:
            return error_response("This account has attendance or child-note history. Disable its login to preserve those records.", 409)
    try:
        if linked_user:
            db.session.delete(linked_user)
            db.session.flush()
        db.session.delete(teacher)
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not delete teacher")
        return error_response("Could not delete the teacher because related records still exist.", 409)
    return success_response("Teacher deleted.", {"id": teacher_id})
