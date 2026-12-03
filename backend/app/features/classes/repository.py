"""Database queries and persistence for classrooms."""

from sqlalchemy import func

from app.extensions import db
from app.features.attendance.models import Attendance
from app.features.children.models import Child
from app.features.classes.models import Classroom


def list_classes(teacher_id=None):
    query = Classroom.query
    if teacher_id is not None:
        query = query.filter_by(teacher_id=teacher_id)
    return query.order_by(Classroom.name.asc()).all()


def find_class(class_id):
    return db.session.get(Classroom, class_id)


def find_class_by_name(name, exclude_id=None):
    query = Classroom.query.filter(func.lower(Classroom.name) == name.lower())
    if exclude_id is not None:
        query = query.filter(Classroom.id != exclude_id)
    return query.first()


def find_child_count(class_id):
    return db.session.query(func.count(Child.id)).filter_by(classroom_id=class_id).scalar() or 0


def find_attendance_count(class_id):
    return db.session.query(func.count(Attendance.id)).filter_by(classroom_id=class_id).scalar() or 0


def save_changes():
    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
