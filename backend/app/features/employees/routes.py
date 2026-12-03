"""Employee Blueprint routes."""

from flask import Blueprint

from app.features.employees.controller import (
    create_employee_request,
    deactivate_employee_request,
    list_employees_request,
    reactivate_employee_request,
    update_employee_request,
)


employees_bp = Blueprint("employees", __name__, url_prefix="/api/v1/employees")


@employees_bp.get("")
def list_employees_route():
    return list_employees_request()


@employees_bp.post("")
def create_employee_route():
    return create_employee_request()


@employees_bp.patch("/<int:employee_id>")
def update_employee_route(employee_id):
    return update_employee_request(employee_id)


@employees_bp.delete("/<int:employee_id>")
def deactivate_employee_route(employee_id):
    return deactivate_employee_request(employee_id)


@employees_bp.post("/<int:employee_id>/reactivate")
def reactivate_employee_route(employee_id):
    return reactivate_employee_request(employee_id)
