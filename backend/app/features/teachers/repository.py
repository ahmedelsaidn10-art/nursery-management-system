"""Database queries and persistence for teachers."""

from sqlalchemy import func

from app.extensions import db
from app.features.auth.models import User
from app.features.teachers.models import Teacher


def list_teachers():
    return Teacher.query.order_by(Teacher.name.asc()).all()


def find_teacher(teacher_id):
    return db.session.get(Teacher, teacher_id)


def find_teacher_by_email(email, exclude_id=None):
    query = Teacher.query.filter(func.lower(Teacher.email) == email.lower())
    if exclude_id is not None:
        query = query.filter(Teacher.id != exclude_id)
    return query.first()


def find_user_by_email(email, exclude_id=None):
    query = User.query.filter(func.lower(User.email) == email.lower())
    if exclude_id is not None:
        query = query.filter(User.id != exclude_id)
    return query.first()


def save_changes():
    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
