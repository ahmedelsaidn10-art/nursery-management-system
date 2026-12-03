"""Database queries and persistence for authentication and bootstrap state."""

from datetime import datetime, timedelta

from sqlalchemy import case, delete, func, select
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.features.auth.models import (
    AdminBootstrapAttempt,
    AdminBootstrapState,
    User,
)

BOOTSTRAP_STATE_ID = 1
BOOTSTRAP_ATTEMPT_LIMIT = 5
BOOTSTRAP_WINDOW = timedelta(minutes=15)


def find_user_by_email(email):
    return User.query.filter(func.lower(User.email) == email).first()


def find_user_by_id(user_id):
    return db.session.get(User, user_id)


def is_first_admin_registration_closed():
    state = db.session.get(AdminBootstrapState, BOOTSTRAP_STATE_ID)
    if state and state.completed:
        return True
    admin_exists = db.session.execute(
        select(User.id).where(User.role == "Admin").limit(1)
    ).first() is not None
    if admin_exists and state:
        state.completed = True
        db.session.commit()
    return admin_exists


def consume_bootstrap_attempt(ip_hash, now=None):
    """Atomically count a submission using a MySQL/TiDB upsert."""
    now = now or datetime.utcnow()
    reset_before = now - BOOTSTRAP_WINDOW
    attempts = AdminBootstrapAttempt.__table__

    dialect = db.session.get_bind().dialect.name
    insert = sqlite_insert if dialect == "sqlite" else mysql_insert
    statement = insert(attempts).values(
        ip_hash=ip_hash,
        window_started_at=now,
        attempt_count=1,
    )
    update_values = {
        "attempt_count": case(
            (attempts.c.window_started_at <= reset_before, 1),
            else_=attempts.c.attempt_count + 1,
        ),
        # MySQL evaluates ON DUPLICATE KEY assignments from left to right, so
        # reset the count before moving the window timestamp forward.
        "window_started_at": case(
            (attempts.c.window_started_at <= reset_before, now),
            else_=attempts.c.window_started_at,
        ),
    }
    if dialect == "sqlite":
        statement = statement.on_conflict_do_update(
            index_elements=[attempts.c.ip_hash], set_=update_values
        )
    else:
        statement = statement.on_duplicate_key_update(**update_values)

    try:
        db.session.execute(delete(attempts).where(attempts.c.window_started_at <= now - timedelta(days=1)))
        db.session.execute(statement)
        count = db.session.execute(
            select(AdminBootstrapAttempt.attempt_count).where(
                AdminBootstrapAttempt.ip_hash == ip_hash
            )
        ).scalar_one()
        db.session.commit()
        return count
    except Exception:
        db.session.rollback()
        raise


def create_first_admin(name, email, password_hash):
    """Create the only initial Admin while holding the seeded guard row."""
    try:
        state = db.session.execute(
            select(AdminBootstrapState)
            .where(AdminBootstrapState.id == BOOTSTRAP_STATE_ID)
            .with_for_update()
        ).scalar_one_or_none()

        if state is None:
            db.session.rollback()
            return None, "not_configured"

        if state.completed:
            db.session.rollback()
            return None, "closed"

        admin_exists = db.session.execute(
            select(User.id).where(User.role == "Admin").limit(1)
        ).first()
        if admin_exists:
            state.completed = True
            db.session.commit()
            return None, "closed"

        user = User(
            name=name,
            email=email,
            password_hash=password_hash,
            role="Admin",
            is_active=True,
            can_mark_attendance=False,
        )
        db.session.add(user)
        state.completed = True
        db.session.commit()
        return user, None
    except IntegrityError:
        db.session.rollback()
        if find_user_by_email(email):
            return None, "email_exists"
        raise
    except Exception:
        db.session.rollback()
        raise
