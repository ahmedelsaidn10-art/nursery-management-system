from app.extensions import db


class Classroom(db.Model):
    __tablename__ = "classrooms"
    __table_args__ = (db.UniqueConstraint("name", name="uq_classrooms_name"),)

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    stage = db.Column(db.String(80), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False, index=True)
    capacity = db.Column(db.Integer, nullable=False)
    description = db.Column(db.String(300))
    created_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now())
    updated_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now(), onupdate=db.func.now())

    teacher = db.relationship("Teacher", back_populates="classrooms")
    children = db.relationship("Child", back_populates="classroom")
    attendance_records = db.relationship("Attendance", back_populates="classroom")
