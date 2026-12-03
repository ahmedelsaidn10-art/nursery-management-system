"""Attendance workflows, duplicate protection, and classroom-scope checks."""

from datetime import date

from flask import current_app

from app.core.permissions import current_user, has_role
from app.core.responses import error_response, success_response
from app.extensions import db
from app.features.attendance import repository
from app.features.attendance.models import Attendance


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
    return [classroom.id for classroom in user.teacher.classrooms]


def _scope(user):
    if user.role != "Teacher":
        return None, None
    if not user.teacher_id or not user.teacher:
        return None, error_response("No teacher profile is linked to this account.", 404)
    return _teacher_classroom_ids(user), None


def _parse_date(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = date.fromisoformat(value)
    except ValueError:
        return None
    return parsed if parsed.isoformat() == value else None


def _record_payload(record):
    return {
        "childId": record.child_id,
        "classroomId": record.classroom_id,
        "date": record.date.isoformat(),
        "status": record.status,
    }


def list_attendance(params):
    user, denied = _authorize("Admin", "Employee", "Teacher")
    if denied:
        return denied
    classroom_ids, denied = _scope(user)
    if denied:
        return denied

    start_value = params.get("startDate")
    end_value = params.get("endDate")
    if start_value is not None or end_value is not None:
        start_date = _parse_date(start_value)
        end_date = _parse_date(end_value)
        if not start_date or not end_date or end_date < start_date:
            return error_response("Provide a valid startDate and endDate.", 400)
        records = repository.list_records(start_date, end_date, classroom_ids)
        days = {}
        for record in records:
            days.setdefault(record.date.isoformat(), []).append(_record_payload(record))
        return success_response("Attendance report loaded.", {
            "days": [{"date": day, "records": rows} for day, rows in days.items()]
        })

    day = _parse_date(params.get("date"))
    if not day:
        return error_response("Provide a valid date in YYYY-MM-DD format.", 400)
    rows = repository.list_children_with_attendance(day, classroom_ids)
    records = [
        {
            "childId": child.id,
            "classroomId": child.classroom_id,
            "date": day.isoformat(),
            "status": record.status if record else "unrecorded",
        }
        for child, record in rows
    ]
    return success_response("Attendance loaded.", {"records": records})


def _validate_write(user, data):
    day = _parse_date(data.get("date"))
    if not day:
        return None, None, error_response("Provide a valid date in YYYY-MM-DD format.", 400)
    if day != date.today():
        return None, None, error_response("Attendance can only be added or changed for today.", 403)
    classroom_ids, denied = _scope(user)
    if denied:
        return None, None, denied
    if user.role == "Teacher" and not user.can_mark_attendance:
        return None, None, error_response("Your account does not have attendance permission.", 403)
    if user.role == "Employee" and not user.can_mark_attendance:
        return None, None, error_response("Your account does not have attendance permission.", 403)
    return day, classroom_ids, None


def update_attendance(child_id, data):
    user, denied = _authorize("Admin", "Employee", "Teacher")
    if denied:
        return denied
    day, classroom_ids, denied = _validate_write(user, data)
    if denied:
        return denied
    child = repository.find_child(child_id)
    if not child:
        return error_response("Child not found.", 404)
    if classroom_ids is not None and child.classroom_id not in classroom_ids:
        return error_response("You can only record attendance for children in your assigned classes.", 403)

    status = data.get("status")
    if not isinstance(status, str) or status not in {"present", "absent", "unrecorded"}:
        return error_response("Status must be present or absent.", 400, {"status": "Invalid attendance status."})
    record = repository.find_record(child.id, day)
    if status == "unrecorded":
        if record:
            db.session.delete(record)
    elif record:
        record.status = status
        record.classroom_id = child.classroom_id
        record.marked_by = user.id
    else:
        db.session.add(Attendance(
            child_id=child.id,
            classroom_id=child.classroom_id,
            date=day,
            status=status,
            marked_by=user.id,
        ))
    try:
        repository.save_records()
    except Exception:
        current_app.logger.exception("Could not update attendance")
        return error_response("Could not save attendance. Try again.", 409)
    updated = repository.find_record(child.id, day)
    return success_response("Attendance updated.", {
        "record": _record_payload(updated) if updated else {
            "childId": child.id, "classroomId": child.classroom_id,
            "date": day.isoformat(), "status": "unrecorded",
        }
    })


def mark_present(data):
    user, denied = _authorize("Admin", "Employee", "Teacher")
    if denied:
        return denied
    day, classroom_ids, denied = _validate_write(user, data)
    if denied:
        return denied
    raw_ids = data.get("childIds")
    if not isinstance(raw_ids, list) or not raw_ids or len(raw_ids) > 500:
        return error_response("childIds must contain between 1 and 500 child ids.", 400)
    child_ids = []
    for value in raw_ids:
        if isinstance(value, bool):
            return error_response("childIds must contain valid ids.", 400)
        try:
            child_id = int(value)
            if str(child_id) != str(value).strip():
                raise ValueError
        except (TypeError, ValueError):
            return error_response("childIds must contain valid ids.", 400)
        if child_id not in child_ids:
            child_ids.append(child_id)
    children = repository.find_children(child_ids)
    if len(children) != len(child_ids):
        return error_response("One or more children were not found.", 404)
    if classroom_ids is not None and any(child.classroom_id not in classroom_ids for child in children):
        return error_response("You can only record attendance for children in your assigned classes.", 403)
    try:
        for child in children:
            record = repository.find_record(child.id, day)
            if record:
                record.status = "present"
                record.classroom_id = child.classroom_id
                record.marked_by = user.id
            else:
                db.session.add(Attendance(
                    child_id=child.id,
                    classroom_id=child.classroom_id,
                    date=day,
                    status="present",
                    marked_by=user.id,
                ))
        repository.save_records()
    except Exception:
        current_app.logger.exception("Could not mark children present")
        return error_response("Could not save attendance. Try again.", 409)
    records = [
        _record_payload(repository.find_record(child.id, day))
        for child in children
    ]
    return success_response("Attendance marked present.", {"records": records})
