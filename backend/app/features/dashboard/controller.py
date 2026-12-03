"""Translate dashboard HTTP requests into service calls."""

from app.features.dashboard import service


def get_dashboard_request():
    return service.get_dashboard()
