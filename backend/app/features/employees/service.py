"""Employee business rules, authorization, and account workflows."""

from datetime import date

from flask import current_app

from app.core.permissions import current_user, has_role
from app.core.responses import error_response, success_response
from app.core.security import hash_password
from app.extensions import db
from app.features.auth.models import User
from app.features.employees import repository
from app.features.employees.models import Employee


def _employee_payload(employee):
    user = employee.user
    return {
        "id": employee.id,
        "name": employee.name,
        "email": employee.email,
        "roleTitle": employee.role_title,
        "hireDate": employee.hire_date.isoformat(),
        "photoUrl": employee.photo_url or (user.photo_url if user else None),
        "isActive": employee.is_active,
        "hasAccount": user is not None,
        "accountStatus": "inactive" if not employee.is_active or (user and not user.is_active)
        else "active" if user else "no_account",
        "permissions": {
            "attendance": bool(user and user.can_mark_attendance),
            "manageTeachers": bool(user and user.can_manage_teachers),
        },
        "createdAt": employee.created_at.isoformat() if employee.created_at else None,
    }


def _validate_fields(data, creating=False, allow_account_creation=False):
    errors = {}
    name = data.get("name")
    email = data.get("email")
    role_title = data.get("roleTitle", data.get("role_title"))
    hire_date_raw = data.get("hireDate", data.get("hire_date"))
    name = name.strip() if isinstance(name, str) else ""
    email = email.strip().lower() if isinstance(email, str) else ""
    role_title = role_title.strip() if isinstance(role_title, str) else ""

    if len(name) < 2 or len(name) > 120:
        errors["name"] = "Enter a name between 2 and 120 characters."
    email_parts = email.rsplit("@", 1)
    if (len(email) > 254 or len(email_parts) != 2 or not email_parts[0]
            or not email_parts[1] or "." not in email_parts[1]):
        errors["email"] = "Enter a valid email address."
    if len(role_title) < 2 or len(role_title) > 120:
        errors["roleTitle"] = "Enter a job title between 2 and 120 characters."

    parsed_date = None
    if not isinstance(hire_date_raw, str):
        errors["hireDate"] = "A hire date is required."
    else:
        try:
            parsed_date = date.fromisoformat(hire_date_raw)
            if parsed_date > date.today():
                errors["hireDate"] = "Hire date cannot be in the future."
        except ValueError:
            errors["hireDate"] = "Enter a valid ISO date (YYYY-MM-DD)."

    photo_key = "photoUrl" if "photoUrl" in data else "photo_url"
    photo_provided = photo_key in data
    photo_url = data.get(photo_key)
    if photo_url is not None and (not isinstance(photo_url, str) or len(photo_url) > 500):
        errors["photoUrl"] = "Photo URL must be 500 characters or fewer."

    password = data.get("password", data.get("initialPassword", ""))
    create_account = data.get("createAccount", data.get("create_account", False))
    if not isinstance(create_account, bool):
        errors["createAccount"] = "Expected true or false."
    if create_account and (creating or allow_account_creation):
        if not isinstance(password, str) or not 8 <= len(password) <= 128:
            errors["password"] = "Password must be between 8 and 128 characters."
    elif create_account:
        errors["createAccount"] = "An account cannot be added to this employee in the current state."
    elif password:
        errors["password"] = "Password can only be set when creating a login account."

    permissions = data.get("permissions")
    attendance_permission = None
    manage_teachers_permission = None
    if permissions is not None:
        if (not isinstance(permissions, dict)
                or not isinstance(permissions.get("attendance"), bool)
                or not isinstance(permissions.get("manageTeachers", False), bool)):
            errors["permissions"] = "Employee permissions must be true or false."
        else:
            attendance_permission = permissions["attendance"]
            manage_teachers_permission = permissions.get("manageTeachers", False)
            if attendance_permission and not create_account and creating:
                errors["permissions"] = "Create a login account before granting attendance permission."
            if manage_teachers_permission and not create_account and creating:
                errors["permissions"] = "Create a login account before granting teacher management permission."

    return {
        "name": name,
        "email": email,
        "role_title": role_title,
        "hire_date": parsed_date,
        "photo_url": photo_url.strip() if isinstance(photo_url, str) and photo_url.strip() else None,
        "photo_provided": photo_provided,
        "password": password if isinstance(password, str) else "",
        "create_account": create_account is True,
        "attendance_permission": attendance_permission,
        "manage_teachers_permission": manage_teachers_permission,
    }, errors


def list_employees_request():
    user = current_user()
    if not user:
        return error_response("Sign in to view employees.", 401)
    if not has_role(user, "Admin", "Employee"):
        return error_response("You do not have permission to view employees.", 403)
    records = repository.list_employees(active_only=user.role == "Employee")
    return success_response("Employees loaded.", {"employees": [_employee_payload(item) for item in records]})


def create_employee(data):
    user = current_user()
    if not user:
        return error_response("Sign in to manage employees.", 401)
    if not has_role(user, "Admin"):
        return error_response("Only an administrator can add employees.", 403)
    fields, errors = _validate_fields(data, creating=True)
    if errors:
        return error_response("Review the submitted employee details.", 400, errors)
    if repository.find_employee_by_email(fields["email"]) or repository.find_user_by_email(fields["email"]):
        return error_response("This email address is already in use.", 409, {"email": "Already in use."})

    employee = Employee(
        name=fields["name"], email=fields["email"], role_title=fields["role_title"],
        hire_date=fields["hire_date"], photo_url=fields["photo_url"], is_active=True,
    )
    db.session.add(employee)
    try:
        if fields["create_account"]:
            db.session.flush()
            db.session.add(User(
                name=employee.name,
                email=employee.email,
                password_hash=hash_password(fields["password"]),
                role="Employee",
                is_active=True,
                photo_url=employee.photo_url,
                employee_id=employee.id,
                can_mark_attendance=fields["attendance_permission"] is True,
                can_manage_teachers=fields["manage_teachers_permission"] is True,
            ))
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not create employee record and optional account")
        return error_response("Could not save the employee. Check that the email is available and try again.", 409)
    return success_response("Employee created.", {"employee": _employee_payload(employee)}, 201)


def update_employee(employee_id, data):
    user = current_user()
    if not user:
        return error_response("Sign in to manage employees.", 401)
    if not has_role(user, "Admin"):
        return error_response("Only an administrator can update employees.", 403)
    employee = repository.find_employee(employee_id)
    if not employee:
        return error_response("Employee not found.", 404)
    fields, errors = _validate_fields(data, allow_account_creation=True)
    if errors:
        return error_response("Review the submitted employee details.", 400, errors)
    if repository.find_employee_by_email(fields["email"], employee.id):
        return error_response("This email address is already used by another employee.", 409, {"email": "Already in use."})
    linked_user = employee.user
    if fields["create_account"] and linked_user:
        return error_response("This employee already has a login account.", 409)
    if fields["create_account"] and not employee.is_active:
        return error_response("Reactivate the employee before creating a login account.", 409)
    if repository.find_user_by_email(fields["email"], linked_user.id if linked_user else None):
        return error_response("This email address is already used by an account.", 409, {"email": "Already in use."})
    if fields["attendance_permission"] is True and not linked_user and not fields["create_account"]:
        return error_response("Create a login account before granting attendance permission.", 409)
    if fields["manage_teachers_permission"] is True and not linked_user and not fields["create_account"]:
        return error_response("Create a login account before granting teacher management permission.", 409)

    employee.name = fields["name"]
    employee.email = fields["email"]
    employee.role_title = fields["role_title"]
    employee.hire_date = fields["hire_date"]
    if fields["photo_provided"]:
        employee.photo_url = fields["photo_url"]
    if linked_user:
        linked_user.name = employee.name
        linked_user.email = employee.email
        if fields["attendance_permission"] is not None:
            linked_user.can_mark_attendance = fields["attendance_permission"]
        if fields["manage_teachers_permission"] is not None:
            linked_user.can_manage_teachers = fields["manage_teachers_permission"]
        if fields["photo_provided"]:
            linked_user.photo_url = employee.photo_url
    elif fields["create_account"]:
        db.session.add(User(
            name=employee.name,
            email=employee.email,
            password_hash=hash_password(fields["password"]),
            role="Employee",
            is_active=True,
            photo_url=employee.photo_url,
            employee_id=employee.id,
            can_mark_attendance=fields["attendance_permission"] is True,
            can_manage_teachers=fields["manage_teachers_permission"] is True,
        ))
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not update employee")
        return error_response("Could not save employee changes. Check that the email is available.", 409)
    return success_response("Employee updated.", {"employee": _employee_payload(employee)})


def deactivate_employee(employee_id):
    user = current_user()
    if not user:
        return error_response("Sign in to manage employees.", 401)
    if not has_role(user, "Admin"):
        return error_response("Only an administrator can deactivate employees.", 403)
    employee = repository.find_employee(employee_id)
    if not employee:
        return error_response("Employee not found.", 404)
    if not employee.is_active:
        return error_response("Employee is already deactivated.", 409)
    employee.is_active = False
    if employee.user:
        employee.user.is_active = False
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not deactivate employee and linked account")
        return error_response("Could not deactivate the employee. Try again.", 503)
    return success_response("Employee deactivated.", {"employee": _employee_payload(employee)})


def reactivate_employee(employee_id):
    user = current_user()
    if not user:
        return error_response("Sign in to manage employees.", 401)
    if not has_role(user, "Admin"):
        return error_response("Only an administrator can reactivate employees.", 403)
    employee = repository.find_employee(employee_id)
    if not employee:
        return error_response("Employee not found.", 404)
    if employee.is_active and (not employee.user or employee.user.is_active):
        return error_response("Employee is already active.", 409)
    employee.is_active = True
    if employee.user:
        employee.user.is_active = True
    try:
        repository.save_changes()
    except Exception:
        current_app.logger.exception("Could not reactivate employee and linked account")
        return error_response("Could not reactivate the employee. Try again.", 503)
    return success_response("Employee reactivated.", {"employee": _employee_payload(employee)})
