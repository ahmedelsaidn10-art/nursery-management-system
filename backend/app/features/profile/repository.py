"""Database queries used by profile workflows."""

from sqlalchemy import func, select, update

from app.extensions import db
from app.features.attendance.models import Attendance
from app.features.auth.models import AdminBootstrapState, User
from app.features.notes.models import ChildNote


BOOTSTRAP_STATE_ID = 1


def find_user_by_id(user_id):
    return db.session.get(User, user_id)


def find_user_by_email(email):
    return User.query.filter(func.lower(User.email) == email.lower()).first()


def save_user(user):
    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return user


def delete_initial_admin_and_reopen_registration(user):
    """Delete the only Admin while preserving attendance and note records."""
    try:
        state = db.session.execute(
            select(AdminBootstrapState)
            .where(AdminBootstrapState.id == BOOTSTRAP_STATE_ID)
            .with_for_update()
        ).scalar_one_or_none()
        if state is None:
            db.session.rollback()
            return "not_configured"

        another_admin = db.session.execute(
            select(User.id)
            .where(User.role == "Admin", User.id != user.id)
            .limit(1)
        ).first()
        if another_admin:
            db.session.rollback()
            return "other_admin_exists"

        db.session.execute(
            update(Attendance)
            .where(Attendance.marked_by == user.id)
            .values(marked_by=None)
            .execution_options(synchronize_session=False)
        )
        db.session.execute(
            update(ChildNote)
            .where(ChildNote.author_id == user.id)
            .values(author_id=None)
            .execution_options(synchronize_session=False)
        )
        db.session.delete(user)
        state.completed = False
        db.session.commit()
        return None
    except Exception:
        db.session.rollback()
        raise
