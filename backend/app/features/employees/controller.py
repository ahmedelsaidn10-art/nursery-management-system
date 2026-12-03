"""Translate employee HTTP requests into service calls."""

from flask import request

from app.core.responses import error_response
from app.features.employees import service


def list_employees_request():
    return service.list_employees_request()


def create_employee_request():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.create_employee(data)


def update_employee_request(employee_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response("A JSON object is required.", 400)
    return service.update_employee(employee_id, data)


def deactivate_employee_request(employee_id):
    return service.deactivate_employee(employee_id)


def reactivate_employee_request(employee_id):
    return service.reactivate_employee(employee_id)
