"""Authentication workflows and account-session business rules."""

import hashlib
import hmac

from flask import current_app, request

from app.core.responses import error_response, success_response
from app.core.security import (
    clear_auth_cookie,
    create_access_token,
    decode_access_token,
    hash_password,
    set_auth_cookie,
    verify_password,
)
from app.features.auth import repository


def _user_payload(user):
    assigned_class_ids = []
    if user.teacher:
        assigned_class_ids = [classroom.id for classroom in user.teacher.classrooms]

    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "isActive": user.is_active,
        "photoUrl": user.photo_url,
        "employeeId": user.employee_id,
        "teacherId": user.teacher_id,
        "canMarkAttendance": user.can_mark_attendance,
        "canManageTeachers": user.can_manage_teachers,
        "assignedClassIds": assigned_class_ids,
    }


def login(data):
    email = str(data.get("email", "")).strip().lower()
    password = data.get("password")
    if not email or not isinstance(password, str) or not password:
        return error_response(
            "أدخل البريد الإلكتروني وكلمة المرور.",
            400,
            {"email": "مطلوب", "password": "مطلوب"},
        )

    user = repository.find_user_by_email(email)
    if not user or not user.is_active or not verify_password(user.password_hash, password):
        return error_response("البريد الإلكتروني أو كلمة المرور غير صحيحة.", 401)

    try:
        token = create_access_token(user.id)
    except RuntimeError:
        current_app.logger.exception("JWT secret is not configured")
        return error_response("المصادقة غير مُهيأة على الخادم.", 503)

    response, status = success_response(
        "تم تسجيل الدخول بنجاح.",
        {"user": _user_payload(user)},
    )
    return set_auth_cookie(response, token, persistent=data.get("remember") is True), status


def register_first_admin(data):
    if repository.is_first_admin_registration_closed():
        return error_response("تم إغلاق تسجيل المدير الأول بالفعل.", 409)

    bootstrap_code = current_app.config.get("ADMIN_BOOTSTRAP_CODE", "")
    if len(bootstrap_code) < 32:
        return error_response(
            "تسجيل المدير الأول غير مُهيأ. اضبط كودًا عشوائيًا بطول 32 حرفًا على الأقل.",
            503,
        )

    raw_name = data.get("name")
    raw_email = data.get("email")
    name = raw_name.strip() if isinstance(raw_name, str) else ""
    email = raw_email.strip().lower() if isinstance(raw_email, str) else ""
    password = data.get("password")
    submitted_code = data.get("bootstrap_code")

    errors = {}
    if len(name) < 2 or len(name) > 120:
        errors["name"] = "يجب أن يكون الاسم بين حرفين و120 حرفًا."
    email_parts = email.rsplit("@", 1) if isinstance(email, str) else []
    if (
        len(email) > 254
        or len(email_parts) != 2
        or not email_parts[0]
        or not email_parts[1]
        or "." not in email_parts[1]
    ):
        errors["email"] = "أدخل بريدًا إلكترونيًا صحيحًا."
    if not isinstance(password, str) or len(password) < 8 or len(password) > 128:
        errors["password"] = "يجب أن تكون كلمة المرور بين 8 و128 حرفًا."
    if not isinstance(submitted_code, str) or not submitted_code.strip():
        errors["bootstrap_code"] = "كود التفعيل مطلوب."
    if errors:
        return error_response("راجع البيانات المدخلة.", 400, errors)

    client_ip = request.remote_addr or "unknown"
    ip_hash = hmac.new(
        bootstrap_code.encode("utf-8"),
        client_ip.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    try:
        attempts = repository.consume_bootstrap_attempt(ip_hash)
    except Exception:
        current_app.logger.exception("Could not record admin bootstrap attempt")
        return error_response("تعذر التحقق من طلب التسجيل حاليًا.", 503)

    if attempts > repository.BOOTSTRAP_ATTEMPT_LIMIT:
        return error_response("تجاوزت عدد المحاولات المسموح. حاول بعد 15 دقيقة.", 429)

    if not hmac.compare_digest(
        submitted_code.encode("utf-8"), bootstrap_code.encode("utf-8")
    ):
        return error_response("كود التفعيل غير صحيح.", 400)

    if repository.find_user_by_email(email):
        return error_response("هذا البريد الإلكتروني مستخدم بالفعل.", 409)

    try:
        user, failure = repository.create_first_admin(name, email, hash_password(password))
    except Exception:
        current_app.logger.exception("Could not create the first admin account")
        return error_response("تعذر إنشاء الحساب حاليًا. حاول مرة أخرى.", 503)

    if failure == "not_configured":
        return error_response("إعداد تسجيل المدير غير مكتمل. طبّق تحديثات قاعدة البيانات أولًا.", 503)
    if failure == "closed":
        return error_response("تم إغلاق تسجيل المدير الأول بالفعل.", 409)
    if failure == "email_exists":
        return error_response("هذا البريد الإلكتروني مستخدم بالفعل.", 409)

    return success_response(
        "تم إنشاء حساب المدير الأول. سجّل الدخول للمتابعة.",
        {"user": _user_payload(user)},
        201,
    )


def current_user():
    token = request.cookies.get(current_app.config["AUTH_COOKIE_NAME"])
    payload = decode_access_token(token)
    if not payload:
        return error_response("انتهت الجلسة أو أنها غير صالحة. سجّل الدخول مرة أخرى.", 401)

    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError):
        return error_response("انتهت الجلسة أو أنها غير صالحة. سجّل الدخول مرة أخرى.", 401)

    user = repository.find_user_by_id(user_id)
    if not user or not user.is_active:
        return error_response("انتهت الجلسة أو أنها غير صالحة. سجّل الدخول مرة أخرى.", 401)

    return success_response("تم تحميل المستخدم الحالي.", {"user": _user_payload(user)})


def logout():
    response, status = success_response("تم تسجيل الخروج بنجاح.")
    return clear_auth_cookie(response), status
