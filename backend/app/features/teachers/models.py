from app.extensions import db


class Teacher(db.Model):
    __tablename__ = "teachers"
    __table_args__ = (db.UniqueConstraint("email", name="uq_teachers_email"),)

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False, index=True)
    email = db.Column(db.String(254), nullable=False)
    hire_date = db.Column(db.Date, nullable=False)
    photo_url = db.Column(db.String(500))
    created_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now())
    updated_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now(), onupdate=db.func.now())

    user = db.relationship("User", back_populates="teacher", foreign_keys="User.teacher_id", uselist=False)
    classrooms = db.relationship("Classroom", back_populates="teacher")
