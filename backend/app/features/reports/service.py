"""Report calculations and role-specific reporting rules."""

from datetime import date

from app.core.permissions import current_user, has_role
from app.core.responses import error_response, success_response
from app.features.reports import repository


def _parse_date(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = date.fromisoformat(value)
    except ValueError:
        return None
    return parsed if parsed.isoformat() == value else None


def get_report(params):
    user = current_user()
    if not user:
        return error_response("Sign in to continue.", 401)
    if not has_role(user, "Admin"):
        return error_response("Reports are available to administrators only.", 403)

    start_date = _parse_date(params.get("startDate"))
    end_date = _parse_date(params.get("endDate"))
    if not start_date or not end_date or end_date < start_date:
        return error_response("Provide a valid startDate and endDate.", 400)

    demographics = repository.child_demographics()
    boys = demographics.get("\u0630\u0643\u0631", 0)
    girls = demographics.get("\u0623\u0646\u062b\u0649", 0)
    daily_rows = repository.attendance_by_day(start_date, end_date)
    daily = [
        {"date": day.isoformat(), "present": int(present or 0), "absent": int(absent or 0)}
        for day, present, absent in daily_rows
    ]
    present = sum(item["present"] for item in daily)
    absent = sum(item["absent"] for item in daily)
    recorded = present + absent

    class_attendance = repository.attendance_by_class(start_date, end_date)
    classes = []
    for classroom_id, name, stage, capacity, enrolled in repository.classrooms_with_enrollment():
        attendance = class_attendance.get(classroom_id, {})
        classes.append({
            "id": classroom_id,
            "name": name,
            "stage": stage,
            "capacity": capacity,
            "enrolled": int(enrolled or 0),
            "present": int(attendance.get("present") or 0),
            "absent": int(attendance.get("absent") or 0),
        })

    return success_response("Report loaded.", {
        "totalChildren": sum(demographics.values()),
        "present": present,
        "absent": absent,
        "attendanceRate": round(present / recorded * 100) if recorded else None,
        "boys": boys,
        "girls": girls,
        "classes": classes,
        "daily": daily,
    })
