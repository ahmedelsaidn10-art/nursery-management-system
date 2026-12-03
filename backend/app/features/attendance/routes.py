"""Attendance Blueprint routes."""

from flask import Blueprint

from app.features.attendance.controller import (
    list_attendance_request,
    mark_present_request,
    update_attendance_request,
)


attendance_bp = Blueprint("attendance", __name__, url_prefix="/api/v1/attendance")


@attendance_bp.get("")
def list_attendance_route():
    return list_attendance_request()


@attendance_bp.put("/bulk-present")
def mark_present_route():
    return mark_present_request()


@attendance_bp.put("/<int:child_id>")
def update_attendance_route(child_id):
    return update_attendance_request(child_id)
