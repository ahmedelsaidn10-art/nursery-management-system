"""Database queries and persistence for employee records."""

from sqlalchemy import func

from app.extensions import db
from app.features.auth.models import User
from app.features.employees.models import Employee


def list_employees(active_only=False):
    query = Employee.query
    if active_only:
        query = query.filter_by(is_active=True)
    return query.order_by(Employee.name.asc()).all()


def find_employee(employee_id):
    return db.session.get(Employee, employee_id)


def find_employee_by_email(email, exclude_id=None):
    query = Employee.query.filter(func.lower(Employee.email) == email.lower())
    if exclude_id is not None:
        query = query.filter(Employee.id != exclude_id)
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
