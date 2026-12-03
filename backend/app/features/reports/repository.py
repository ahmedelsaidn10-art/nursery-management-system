"""Database aggregates used to build management reports."""

from sqlalchemy import case, func

from app.extensions import db
from app.features.attendance.models import Attendance
from app.features.children.models import Child
from app.features.classes.models import Classroom


def child_demographics():
    rows = db.session.query(Child.gender, func.count(Child.id)).group_by(Child.gender).all()
    return {gender: count for gender, count in rows}


def classrooms_with_enrollment():
    return (
        db.session.query(
            Classroom.id,
            Classroom.name,
            Classroom.stage,
            Classroom.capacity,
            func.count(Child.id),
        )
        .outerjoin(Child, Child.classroom_id == Classroom.id)
        .group_by(Classroom.id, Classroom.name, Classroom.stage, Classroom.capacity)
        .order_by(Classroom.name.asc(), Classroom.id.asc())
        .all()
    )


def attendance_by_day(start_date, end_date):
    return (
        db.session.query(
            Attendance.date,
            func.sum(case((Attendance.status == "present", 1), else_=0)),
            func.sum(case((Attendance.status == "absent", 1), else_=0)),
        )
        .filter(Attendance.date >= start_date, Attendance.date <= end_date)
        .group_by(Attendance.date)
        .order_by(Attendance.date.asc())
        .all()
    )


def attendance_by_class(start_date, end_date):
    rows = (
        db.session.query(
            Attendance.classroom_id,
            func.sum(case((Attendance.status == "present", 1), else_=0)),
            func.sum(case((Attendance.status == "absent", 1), else_=0)),
        )
        .filter(Attendance.date >= start_date, Attendance.date <= end_date)
        .group_by(Attendance.classroom_id)
        .all()
    )
    return {classroom_id: {"present": present, "absent": absent} for classroom_id, present, absent in rows}
