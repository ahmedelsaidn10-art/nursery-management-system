from app.extensions import db


class Attendance(db.Model):
    __tablename__ = "attendance"
    __table_args__ = (
        db.UniqueConstraint("child_id", "date", name="uq_attendance_child_date"),
        db.Index("ix_attendance_class_date", "classroom_id", "date"),
    )

    id = db.Column(db.Integer, primary_key=True)
    child_id = db.Column(db.Integer, db.ForeignKey("children.id", ondelete="RESTRICT"), nullable=False)
    classroom_id = db.Column(db.Integer, db.ForeignKey("classrooms.id", ondelete="RESTRICT"), nullable=False)
    date = db.Column(db.Date, nullable=False)
    status = db.Column(db.Enum("present", "absent", name="attendance_status"), nullable=False)
    marked_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="RESTRICT"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now())
    updated_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now(), onupdate=db.func.now())

    child = db.relationship("Child", back_populates="attendance_records")
    classroom = db.relationship("Classroom", back_populates="attendance_records")
    marker = db.relationship("User", back_populates="marked_attendance")
