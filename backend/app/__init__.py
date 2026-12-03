from flask import Flask, current_app, request
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from werkzeug.exceptions import HTTPException
from werkzeug.middleware.proxy_fix import ProxyFix

from app.config import Config
from app.core.responses import error_response
from app.core.security import has_trusted_origin
from app.extensions import cors, db, migrate
from app.features.attendance.models import Attendance
from app.features.auth.models import AdminBootstrapAttempt, AdminBootstrapState, User
from app.features.children.models import Child
from app.features.classes.models import Classroom
from app.features.employees.models import Employee
from app.features.notes.models import ChildNote
from app.features.teachers.models import Teacher
from app.features.auth.routes import auth_bp
from app.features.profile.routes import profile_bp
from app.features.employees.routes import employees_bp
from app.features.teachers.routes import teachers_bp
from app.features.classes.routes import classes_bp
from app.features.children.routes import children_bp
from app.features.attendance.routes import attendance_bp
from app.features.reports.routes import reports_bp
from app.features.dashboard.routes import dashboard_bp
from app.features.notes.routes import child_notes_bp, notes_bp


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    proxy_fix_x_for = int(app.config.get("PROXY_FIX_X_FOR", 0))
    if proxy_fix_x_for > 0:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=proxy_fix_x_for)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["FRONTEND_ORIGINS"]}},
        supports_credentials=True,
    )
    if app.config.get("SQLALCHEMY_DATABASE_URI"):
        db.init_app(app)
        migrate.init_app(app, db)
    app.register_blueprint(auth_bp)
    app.register_blueprint(profile_bp)
    app.register_blueprint(employees_bp)
    app.register_blueprint(teachers_bp)
    app.register_blueprint(classes_bp)
    app.register_blueprint(children_bp)
    app.register_blueprint(attendance_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(notes_bp)
    app.register_blueprint(child_notes_bp)

    @app.before_request
    def protect_cookie_authenticated_writes():
        if (
            request.path.startswith("/api/v1/")
            and request.method not in {"GET", "HEAD", "OPTIONS"}
            and not has_trusted_origin()
        ):
            return error_response("مصدر الطلب غير مسموح به.", 403)

    @app.errorhandler(HTTPException)
    def handle_http_error(error):
        return error_response(error.description, error.code or 500)

    @app.errorhandler(Exception)
    def handle_unexpected_error(error):
        current_app.logger.exception("Unhandled API error")
        return error_response("حدث خطأ غير متوقع في الخادم.", 500)

    @app.get("/api/v1/health")
    def health_check():
        return {"success": True, "message": "API is healthy.", "data": {"status": "ok"}}, 200

    @app.get("/api/v1/health/database")
    def database_health_check():
        if not current_app.config.get("SQLALCHEMY_DATABASE_URI"):
            return {
                "success": False,
                "message": "Database connection is not configured.",
                "data": {"database": "not_configured"},
            }, 503

        try:
            with db.engine.connect() as connection:
                connection.execute(text("SELECT 1"))
            return {
                "success": True,
                "message": "Database is connected.",
                "data": {"database": "connected"},
            }, 200
        except SQLAlchemyError:
            db.session.rollback()
            current_app.logger.exception("TiDB health check failed")
            return {
                "success": False,
                "message": "Database connection is unavailable.",
                "data": {"database": "unavailable"},
            }, 503

    return app
