from app.extensions import db


class ChildNote(db.Model):
    __tablename__ = "child_notes"
    __table_args__ = (db.Index("ix_child_notes_child_created", "child_id", "created_at"),)

    id = db.Column(db.Integer, primary_key=True)
    child_id = db.Column(db.Integer, db.ForeignKey("children.id", ondelete="RESTRICT"), nullable=False)
    author_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="RESTRICT"), nullable=True)
    text = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now())

    child = db.relationship("Child", back_populates="notes")
    author = db.relationship("User", back_populates="child_notes")
