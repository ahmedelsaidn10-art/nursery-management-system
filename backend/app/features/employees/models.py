from app.extensions import db


class Employee(db.Model):
    __tablename__ = "employees"
    __table_args__ = (db.UniqueConstraint("email", name="uq_employees_email"),)

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False, index=True)
    email = db.Column(db.String(254), nullable=False)
    role_title = db.Column(db.String(120), nullable=False)
    hire_date = db.Column(db.Date, nullable=False)
    photo_url = db.Column(db.String(500))
    is_active = db.Column(db.Boolean, nullable=False, default=True, server_default=db.text("1"))
    created_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now())
    updated_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now(), onupdate=db.func.now())

    user = db.relationship("User", back_populates="employee", foreign_keys="User.employee_id", uselist=False)
