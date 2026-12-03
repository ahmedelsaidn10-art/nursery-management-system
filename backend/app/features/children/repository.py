"""Database queries and persistence for children."""

from sqlalchemy import func, or_

from app.extensions import db
from app.features.attendance.models import Attendance
from app.features.children.models import Child
from app.features.classes.models import Classroom
from app.features.notes.models import ChildNote


def list_children(classroom_ids=None, classroom_id=None, gender=None, search=None):
    query = Child.query
    if classroom_ids is not None:
        if not classroom_ids:
            return []
        query = query.filter(Child.classroom_id.in_(classroom_ids))
    if classroom_id is not None:
        query = query.filter(Child.classroom_id == classroom_id)
    if gender is not None:
        query = query.filter(Child.gender == gender)
    if search:
        pattern = f"%{search.lower()}%"
        query = query.filter(
            or_(func.lower(Child.name).like(pattern), func.lower(Child.guardian_name).like(pattern))
        )
    return query.order_by(Child.name.asc(), Child.id.asc()).all()


def find_child(child_id):
    return db.session.get(Child, child_id)


def find_classroom(classroom_id):
    return db.session.get(Classroom, classroom_id)


def count_classroom_children(classroom_id, exclude_child_id=None):
    query = Child.query.filter_by(classroom_id=classroom_id)
    if exclude_child_id is not None:
        query = query.filter(Child.id != exclude_child_id)
    return query.count()


def list_notes(classroom_ids=None, classroom_id=None):
    query = ChildNote.query.join(Child, Child.id == ChildNote.child_id)
    if classroom_ids is not None:
        if not classroom_ids:
            return []
        query = query.filter(Child.classroom_id.in_(classroom_ids))
    if classroom_id is not None:
        query = query.filter(Child.classroom_id == classroom_id)
    return query.order_by(ChildNote.created_at.desc(), ChildNote.id.desc()).all()


def save_changes():
    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise


def delete_child_with_history(child):
    """Delete dependent history and the child in the same transaction."""
    try:
        db.session.query(Attendance).filter(Attendance.child_id == child.id).delete(synchronize_session=False)
        db.session.query(ChildNote).filter(ChildNote.child_id == child.id).delete(synchronize_session=False)
        db.session.delete(child)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
