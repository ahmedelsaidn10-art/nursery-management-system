"""Permanent deletion of the initial administrator account."""

from flask import current_app

from app.core.permissions import current_user
from app.core.responses import error_response, success_response
from app.core.security import clear_auth_cookie, verify_password
from app.features.profile import repository


def delete_my_admin_account(data):
    user = current_user()
    if not user:
        return error_response("انتهت الجلسة أو أنها غير صالحة. سجّل الدخول مرة أخرى.", 401)
    if user.role != "Admin":
        return error_response("حذف حساب المدير متاح لمدير النظام فقط.", 403)

    current_password = data.get("current_password")
    if not isinstance(current_password, str) or not current_password:
        return error_response("أدخل كلمة المرور الحالية لتأكيد حذف الحساب.", 400)
    if not verify_password(user.password_hash, current_password):
        return error_response("كلمة المرور الحالية غير صحيحة.", 400)

    bootstrap_code = current_app.config.get("ADMIN_BOOTSTRAP_CODE", "")
    if not isinstance(bootstrap_code, str) or len(bootstrap_code) < 32:
        return error_response(
            "لا يمكن حذف الحساب قبل إعداد كود التفعيل لإنشاء المدير الجديد.", 503
        )

    try:
        failure = repository.delete_initial_admin_and_reopen_registration(user)
    except Exception:
        current_app.logger.exception("Could not delete the initial administrator account")
        return error_response("تعذر حذف حساب المدير حاليًا.", 503)

    if failure == "not_configured":
        return error_response("إعداد تسجيل المدير غير مكتمل. طبّق تحديثات قاعدة البيانات أولًا.", 503)
    if failure == "other_admin_exists":
        return error_response("لا يمكن حذف الحساب مع وجود مدير آخر في النظام.", 409)

    response, status = success_response(
        "تم حذف حساب المدير وفتح تسجيل المدير الجديد.",
        {"registrationOpen": True},
    )
    return clear_auth_cookie(response), status
