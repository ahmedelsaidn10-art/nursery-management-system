"""Current-user profile workflows and administrator editing rules."""

from flask import current_app, request

from app.core.responses import error_response, success_response
from app.core.security import decode_access_token, hash_password, verify_password
from app.features.profile import repository


def _user_from_cookie():
    token = request.cookies.get(current_app.config["AUTH_COOKIE_NAME"])
    payload = decode_access_token(token)
    if not payload:
        return None
    try:
        user_id = int(payload["sub"])
    except (KeyError, TypeError, ValueError):
        return None
    user = repository.find_user_by_id(user_id)
    return user if user and user.is_active else None


def _profile_payload(user):
    assigned_class_ids = [classroom.id for classroom in user.teacher.classrooms] if user.teacher else []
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
        "assignedClassIds": assigned_class_ids,
        "createdAt": user.created_at.isoformat() if user.created_at else None,
    }


def get_my_profile():
    user = _user_from_cookie()
    if not user:
        return error_response("انتهت الجلسة أو أنها غير صالحة. سجّل الدخول مرة أخرى.", 401)
    return success_response("تم تحميل الملف الشخصي.", {"user": _profile_payload(user)})


def update_my_profile(data):
    user = _user_from_cookie()
    if not user:
        return error_response("انتهت الجلسة أو أنها غير صالحة. سجّل الدخول مرة أخرى.", 401)
    if user.role != "Admin":
        return error_response("تعديل الملف الشخصي متاح لمدير النظام فقط.", 403)

    current_password = data.get("current_password")
    if not isinstance(current_password, str) or not current_password:
        return error_response("أدخل كلمة المرور الحالية لتأكيد التغييرات.", 400, {"current_password": "مطلوب"})
    if not verify_password(user.password_hash, current_password):
        return error_response("كلمة المرور الحالية غير صحيحة.", 400, {"current_password": "غير صحيحة"})

    raw_name = data.get("name")
    raw_email = data.get("email")
    name = raw_name.strip() if isinstance(raw_name, str) else ""
    email = raw_email.strip().lower() if isinstance(raw_email, str) else ""
    errors = {}
    if len(name) < 2 or len(name) > 120:
        errors["name"] = "يجب أن يكون الاسم بين حرفين و120 حرفًا."
    email_parts = email.rsplit("@", 1)
    if (
        len(email) > 254
        or len(email_parts) != 2
        or not email_parts[0]
        or not email_parts[1]
        or "." not in email_parts[1]
    ):
        errors["email"] = "أدخل بريدًا إلكترونيًا صحيحًا."
    new_password = data.get("new_password", "")
    if not isinstance(new_password, str):
        errors["new_password"] = "قيمة كلمة المرور غير صحيحة."
    elif new_password and not 8 <= len(new_password) <= 128:
        errors["new_password"] = "يجب أن تكون كلمة المرور بين 8 و128 حرفًا."
    if errors:
        return error_response("راجع البيانات المدخلة.", 400, errors)

    existing_user = repository.find_user_by_email(email)
    if existing_user and existing_user.id != user.id:
        return error_response("هذا البريد الإلكتروني مستخدم بالفعل.", 409, {"email": "مستخدم بالفعل"})

    user.name = name
    user.email = email
    if new_password:
        user.password_hash = hash_password(new_password)

    try:
        repository.save_user(user)
    except Exception:
        current_app.logger.exception("Could not update the current user's profile")
        return error_response("تعذر حفظ بيانات الملف الشخصي حاليًا.", 503)

    return success_response("تم حفظ بيانات الملف الشخصي.", {"user": _profile_payload(user)})
