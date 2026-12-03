"""Database queries for role-scoped dashboard summaries."""

from datetime import timedelta

from sqlalchemy import case, func

from app.extensions import db
from app.features.attendance.models import Attendance
from app.features.children.models import Child
from app.features.classes.models import Classroom


def child_count(classroom_ids=None):
    query = db.session.query(func.count(Child.id))
    if classroom_ids is not None:
        if not classroom_ids:
            return 0
        query = query.filter(Child.classroom_id.in_(classroom_ids))
    return query.scalar() or 0


def classroom_summaries(day, classroom_ids=None):
    query = (
        db.session.query(
            Classroom.id,
            Classroom.name,
            func.count(Child.id),
            func.sum(case(((Attendance.status == "present") & (Attendance.date == day), 1), else_=0)),
            func.sum(case(((Attendance.status == "absent") & (Attendance.date == day), 1), else_=0)),
        )
        .outerjoin(Child, Child.classroom_id == Classroom.id)
        .outerjoin(
            Attendance,
            (Attendance.child_id == Child.id) & (Attendance.date == day),
        )
    )
    if classroom_ids is not None:
        if not classroom_ids:
            return []
        query = query.filter(Classroom.id.in_(classroom_ids))
    return query.group_by(Classroom.id, Classroom.name).order_by(Classroom.name.asc()).all()


def attendance_totals(day, classroom_ids=None):
    query = db.session.query(
        func.sum(case((Attendance.status == "present", 1), else_=0)),
        func.sum(case((Attendance.status == "absent", 1), else_=0)),
    ).filter(Attendance.date == day)
    if classroom_ids is not None:
        if not classroom_ids:
            return 0, 0
        query = query.filter(Attendance.classroom_id.in_(classroom_ids))
    present, absent = query.one()
    return int(present or 0), int(absent or 0)


def recent_attendance(day, classroom_ids=None, limit=10):
    query = (
        db.session.query(Attendance, Child, Classroom)
        .join(Child, Child.id == Attendance.child_id)
        .join(Classroom, Classroom.id == Attendance.classroom_id)
        .filter(Attendance.date == day)
    )
    if classroom_ids is not None:
        if not classroom_ids:
            return []
        query = query.filter(Attendance.classroom_id.in_(classroom_ids))
    return query.order_by(Attendance.updated_at.desc(), Attendance.id.desc()).limit(limit).all()


def weekly_attendance(end_day, classroom_ids=None):
    start_day = end_day - timedelta(days=6)
    query = db.session.query(
        Attendance.date,
        func.sum(case((Attendance.status == "present", 1), else_=0)),
        func.sum(case((Attendance.status == "absent", 1), else_=0)),
    ).filter(Attendance.date >= start_day, Attendance.date <= end_day)
    if classroom_ids is not None:
        if not classroom_ids:
            return {}
        query = query.filter(Attendance.classroom_id.in_(classroom_ids))
    rows = query.group_by(Attendance.date).all()
    return {day: (int(present or 0), int(absent or 0)) for day, present, absent in rows}
