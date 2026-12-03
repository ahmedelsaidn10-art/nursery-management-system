"""Teacher Blueprint routes."""

from flask import Blueprint

from app.features.teachers.controller import (
    create_teacher_request,
    deactivate_teacher_account_request,
    delete_teacher_request,
    list_teachers_request,
    my_teacher_request,
    save_teacher_account_request,
    update_teacher_request,
)


teachers_bp = Blueprint("teachers", __name__, url_prefix="/api/v1/teachers")


@teachers_bp.get("")
def list_teachers_route():
    return list_teachers_request()


@teachers_bp.get("/me")
def my_teacher_route():
    return my_teacher_request()


@teachers_bp.post("")
def create_teacher_route():
    return create_teacher_request()


@teachers_bp.patch("/<int:teacher_id>")
def update_teacher_route(teacher_id):
    return update_teacher_request(teacher_id)


@teachers_bp.delete("/<int:teacher_id>")
def delete_teacher_route(teacher_id):
    return delete_teacher_request(teacher_id)


@teachers_bp.patch("/<int:teacher_id>/account")
def save_teacher_account_route(teacher_id):
    return save_teacher_account_request(teacher_id)


@teachers_bp.delete("/<int:teacher_id>/account")
def deactivate_teacher_account_route(teacher_id):
    return deactivate_teacher_account_request(teacher_id)
