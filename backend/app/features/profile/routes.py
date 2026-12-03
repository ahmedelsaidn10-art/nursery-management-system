"""Profile Blueprint routes."""

from flask import Blueprint

from app.features.profile.controller import (
    delete_my_profile_request,
    get_my_profile_request,
    update_my_profile_request,
)


profile_bp = Blueprint("profile", __name__, url_prefix="/api/v1/profile")


@profile_bp.get("/me")
def get_my_profile_route():
    return get_my_profile_request()


@profile_bp.patch("/me")
def update_my_profile_route():
    return update_my_profile_request()


@profile_bp.delete("/me")
def delete_my_profile_route():
    return delete_my_profile_request()
