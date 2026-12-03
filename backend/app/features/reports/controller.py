"""Translate reporting HTTP requests into service calls."""

from flask import request

from app.features.reports import service


def get_report_request():
    return service.get_report(request.args)
