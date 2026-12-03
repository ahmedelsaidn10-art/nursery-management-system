"""Database queries and persistence for attendance records."""
"""Database queries and persistence for attendance records."""

from app.extensions import db
from app.features.attendance.models import Attendance
from app.features.children.models import Child


def list_children_with_attendance(day, classroom_ids=None):
    query = Child.query.outerjoin(
        Attendance,
        (Attendance.child_id == Child.id) & (Attendance.date == day),
    )
    if classroom_ids is not None:
        if not classroom_ids:
            return []
        query = query.filter(Child.classroom_id.in_(classroom_ids))
    return query.order_by(Child.name.asc(), Child.id.asc()).with_entities(Child, Attendance).all()


def list_records(start_date, end_date, classroom_ids=None):
    query = Attendance.query.filter(Attendance.date >= start_date, Attendance.date <= end_date)
    if classroom_ids is not None:
        if not classroom_ids:
            return []
        query = query.filter(Attendance.classroom_id.in_(classroom_ids))
    return query.order_by(Attendance.date.asc(), Attendance.id.asc()).all()


def find_child(child_id):
    return db.session.get(Child, child_id)


def find_children(child_ids):
    if not child_ids:
        return []
    return Child.query.filter(Child.id.in_(child_ids)).all()


def find_record(child_id, day):
    return Attendance.query.filter_by(child_id=child_id, date=day).one_or_none()


def save_records():
    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
