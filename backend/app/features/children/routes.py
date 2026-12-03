"""Child Blueprint routes."""

from flask import Blueprint

from app.features.children.controller import (
    create_child_request,
    delete_child_request,
    get_child_request,
    list_children_request,
    update_child_request,
)


children_bp = Blueprint("children", __name__, url_prefix="/api/v1/children")


@children_bp.get("")
def list_children_route():
    return list_children_request()


@children_bp.post("")
def create_child_route():
    return create_child_request()


@children_bp.get("/<int:child_id>")
def get_child_route(child_id):
    return get_child_request(child_id)


@children_bp.patch("/<int:child_id>")
def update_child_route(child_id):
    return update_child_request(child_id)


@children_bp.delete("/<int:child_id>")
def delete_child_route(child_id):
    return delete_child_request(child_id)
