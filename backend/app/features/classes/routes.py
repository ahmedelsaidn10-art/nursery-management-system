"""Classroom Blueprint routes."""

from flask import Blueprint

from app.features.classes.controller import (
    create_class_request,
    delete_class_request,
    list_classes_request,
    update_class_request,
)


classes_bp = Blueprint("classes", __name__, url_prefix="/api/v1/classes")


@classes_bp.get("")
def list_classes_route():
    return list_classes_request()


@classes_bp.post("")
def create_class_route():
    return create_class_request()


@classes_bp.patch("/<int:class_id>")
def update_class_route(class_id):
    return update_class_request(class_id)


@classes_bp.delete("/<int:class_id>")
def delete_class_route(class_id):
    return delete_class_request(class_id)
