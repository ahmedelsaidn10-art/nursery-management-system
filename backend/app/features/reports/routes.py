"""Reports Blueprint routes."""

from flask import Blueprint

from app.features.reports.controller import get_report_request


reports_bp = Blueprint("reports", __name__, url_prefix="/api/v1/reports")


@reports_bp.get("")
def get_report_route():
    return get_report_request()
