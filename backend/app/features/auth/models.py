from app.extensions import db


class User(db.Model):
    __tablename__ = "users"
    __table_args__ = (
        db.UniqueConstraint("email", name="uq_users_email"),
        db.UniqueConstraint("employee_id", name="uq_users_employee_id"),
        db.UniqueConstraint("teacher_id", name="uq_users_teacher_id"),
    )

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(254), nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.Enum("Admin", "Employee", "Teacher", name="user_role"), nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True, server_default=db.text("1"))
    photo_url = db.Column(db.String(500))
    employee_id = db.Column(db.Integer, db.ForeignKey("employees.id", ondelete="RESTRICT"))
    teacher_id = db.Column(db.Integer, db.ForeignKey("teachers.id", ondelete="RESTRICT"))
    can_mark_attendance = db.Column(db.Boolean, nullable=False, default=False, server_default=db.text("0"))
    can_manage_teachers = db.Column(db.Boolean, nullable=False, default=False, server_default=db.text("0"))
    created_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now())
    updated_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now(), onupdate=db.func.now())

    employee = db.relationship("Employee", back_populates="user", foreign_keys=[employee_id], uselist=False)
    teacher = db.relationship("Teacher", back_populates="user", foreign_keys=[teacher_id], uselist=False)
    marked_attendance = db.relationship("Attendance", back_populates="marker")
    child_notes = db.relationship("ChildNote", back_populates="author")


class AdminBootstrapState(db.Model):
    """Singleton row that serializes first-admin registration across workers."""

    __tablename__ = "admin_bootstrap_state"

    id = db.Column(db.Integer, primary_key=True)
    completed = db.Column(db.Boolean, nullable=False, default=False, server_default=db.text("0"))


class AdminBootstrapAttempt(db.Model):
    """Per-IP-hash rolling-window counter for bootstrap-code attempts."""

    __tablename__ = "admin_bootstrap_attempts"

    ip_hash = db.Column(db.String(64), primary_key=True)
    window_started_at = db.Column(db.DateTime, nullable=False)
    attempt_count = db.Column(db.Integer, nullable=False, default=0)
