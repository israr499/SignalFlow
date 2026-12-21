"""SignalFlow Smart Traffic Signal Optimization System."""

import os
import sqlite3
from pathlib import Path

from flask import Flask, request, jsonify, render_template, abort
from werkzeug.exceptions import HTTPException

import database
from services.traffic import analyze, validate
from services.numerical import search
from services.simulation import simulate, timing_split


def create_app(database_path=None):
    app = Flask(__name__)

    # Detect Vercel environment
    is_vercel = os.getenv("VERCEL") == "1"

    # Configure SQLite database location
    if is_vercel:
        db_directory = Path("/tmp")
    else:
        db_directory = Path(app.instance_path)
        db_directory.mkdir(parents=True, exist_ok=True)

    app.config.update(
        DATABASE=database_path or db_directory / "signalflow.db",
        MAX_CONTENT_LENGTH=16384,
        TRUSTED_HOSTS=[
            "localhost",
            "127.0.0.1",
            "[::1]",
            "signalflow-opal-sigma.vercel.app",
            "signalflow-git-main-israr-ayubs-projects.vercel.app",
            os.getenv("VERCEL_URL", "localhost"),
            os.getenv("VERCEL_BRANCH_URL", "localhost"),
            os.getenv("VERCEL_PROJECT_PRODUCTION_URL", "localhost")
        ]
    )

    database.init(app)

    # Initialize database
    database.init(app)

    # Request validation
    @app.before_request
    def guard():
        if request.method in ("POST", "DELETE"):
            if request.headers.get("Sec-Fetch-Site") == "cross-site":
                abort(403)

            if request.method == "POST" and not request.is_json:
                abort(415)

    # HTTP error handling
    @app.errorhandler(HTTPException)
    def http_error(error):
        return jsonify(error=error.description), error.code

    # Database error handling
    @app.errorhandler(sqlite3.Error)
    def storage_error(error):
        app.logger.exception("SQLite operation failed")
        return jsonify(
            error="Cannot access simulation history. Check the database."
        ), 503

    # Validate simulation inputs
    def inputs():
        body = request.get_json()

        if not isinstance(body, dict):
            abort(400)

        try:
            c = validate(body.get("c"))
        except ValueError as exc:
            abort(422, description=str(exc))

        mode = body.get("mode", "fixed")

        if mode not in ("fixed", "optimized"):
            abort(422, description="Invalid timing mode.")

        return c, mode

    # Home page
    @app.get("/")
    def home():
        return render_template("index.html")

    # Traffic density analysis
    @app.post("/api/analysis")
    def density():
        return jsonify(analyze(inputs()[0]))

    # Signal optimization
    @app.post("/api/optimize")
    def optimize():
        return jsonify(search(inputs()[0]))

    # Traffic simulation
    @app.post("/api/simulate")
    def simulation():
        return jsonify(simulate(*inputs()))

    # Performance comparison
    @app.post("/api/compare")
    def compare():
        return jsonify(
            simulate(inputs()[0], "optimized")["comparison"]
        )

    # Simulation history
    @app.get("/api/runs")
    def history():
        return jsonify(database.history())

    # Save simulation
    @app.post("/api/runs")
    def save():
        key = database.save(simulate(*inputs()))
        return jsonify(id=key), 201

    # Retrieve simulation report
    @app.get("/api/runs/<int:key>")
    def report(key):
        data = database.load(key)

        if data is None:
            abort(404)

        if "split" not in data:
            data["split"] = timing_split(data)

        return jsonify(data)

    # Delete individual simulation
    @app.delete("/api/runs/<int:key>")
    def remove(key):
        if not database.delete(key):
            abort(404)

        return "", 204

    # Clear simulation history
    @app.delete("/api/runs")
    def clear():
        if request.headers.get("X-Confirm") != "clear":
            abort(400)

        return jsonify(deleted=database.delete())

    return app


# Flask application entry point for Vercel
app = create_app()



# Local development server
if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)