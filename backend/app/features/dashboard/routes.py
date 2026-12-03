"""Dashboard summary Blueprint routes."""

from flask import Blueprint

from app.features.dashboard.controller import get_dashboard_request


dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/v1/dashboard")


@dashboard_bp.get("")
def get_dashboard_route():
    return get_dashboard_request()
