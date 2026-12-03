"""Dashboard summaries and role-specific data aggregation."""

from datetime import date, timedelta

from app.core.permissions import current_user, has_role
from app.core.responses import error_response, success_response
from app.features.dashboard import repository


_WEEKDAYS_AR = (
    "\u0627\u0644\u0627\u062b\u0646\u064a\u0646",
    "\u0627\u0644\u062b\u0644\u0627\u062b\u0627\u0621",
    "\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621",
    "\u0627\u0644\u062e\u0645\u064a\u0633",
    "\u0627\u0644\u062c\u0645\u0639\u0629",
    "\u0627\u0644\u0633\u0628\u062a",
    "\u0627\u0644\u0623\u062d\u062f",
)


def get_dashboard():
    user = current_user()
    if not user:
        return error_response("Sign in to continue.", 401)
    if not has_role(user, "Admin", "Employee", "Teacher"):
        return error_response("You do not have permission to view the dashboard.", 403)

    classroom_ids = None
    if user.role == "Teacher":
        if not user.teacher_id or not user.teacher:
            return error_response("No teacher profile is linked to this account.", 404)
        classroom_ids = [room.id for room in user.teacher.classrooms]

    today = date.today()
    present, absent = repository.attendance_totals(today, classroom_ids)
    classes = [
        {
            "id": classroom_id,
            "name": name,
            "count": int(count or 0),
            "present": int(class_present or 0),
            "absent": int(class_absent or 0),
        }
        for classroom_id, name, count, class_present, class_absent
        in repository.classroom_summaries(today, classroom_ids)
    ]

    attendance = [
        {
            "id": record.id,
            "name": child.name,
            "className": classroom.name,
            "status": "Present" if record.status == "present" else "Absent",
            "updatedAt": record.updated_at.isoformat() if record.updated_at else None,
        }
        for record, child, classroom in repository.recent_attendance(today, classroom_ids)
    ]

    weekly = repository.weekly_attendance(today, classroom_ids)
    week = []
    for offset in range(6, -1, -1):
        day = today - timedelta(days=offset)
        day_present, day_absent = weekly.get(day, (0, 0))
        recorded = day_present + day_absent
        week.append({
            "day": _WEEKDAYS_AR[day.weekday()],
            "date": day.isoformat(),
            "value": round(day_present / recorded * 100) if recorded else None,
        })

    return success_response("Dashboard loaded.", {
        "date": today.isoformat(),
        "summary": {
            "children": repository.child_count(classroom_ids),
            "present": present,
            "absent": absent,
            "classes": len(classes),
        },
        "attendanceByClass": classes,
        "attendance": attendance,
        "week": week,
    })
