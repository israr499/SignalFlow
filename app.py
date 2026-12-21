"""SignalFlow single-operator local application."""
from pathlib import Path
import sqlite3
from flask import Flask, request, jsonify, render_template, abort
from werkzeug.exceptions import HTTPException
import database
from services.traffic import analyze, validate
from services.numerical import search
from services.simulation import simulate, timing_split


def create_app(database_path=None):
    app = Flask(__name__)
    Path(app.instance_path).mkdir(exist_ok=True)
    app.config.update(DATABASE=database_path or Path(app.instance_path)/"signalflow.db",
                      MAX_CONTENT_LENGTH=16384, TRUSTED_HOSTS=["localhost","127.0.0.1","[::1]"])
    database.init(app)

    @app.before_request
    def guard():
        if request.method in ("POST", "DELETE"):
            if request.headers.get("Sec-Fetch-Site") == "cross-site":
                abort(403)
            if request.method == "POST" and not request.is_json:
                abort(415)

    @app.errorhandler(HTTPException)
    def http_error(error):
        return jsonify(error=error.description), error.code

    @app.errorhandler(sqlite3.Error)
    def storage_error(error):
        app.logger.exception("SQLite operation failed")
        return jsonify(error="Cannot access simulation history. Check the database."), 503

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

    @app.get("/")
    def home():
        return render_template("index.html")

    @app.post("/api/analysis")
    def density():
        return jsonify(analyze(inputs()[0]))

    @app.post("/api/optimize")
    def optimize():
        return jsonify(search(inputs()[0]))

    @app.post("/api/simulate")
    def simulation():
        return jsonify(simulate(*inputs()))

    @app.post("/api/compare")
    def compare():
        return jsonify(simulate(inputs()[0], "optimized")["comparison"])

    @app.get("/api/runs")
    def history():
        return jsonify(database.history())

    @app.post("/api/runs")
    def save():
        # Recompute from bounded inputs. Never persist browser-provided scores.
        key = database.save(simulate(*inputs()))
        return jsonify(id=key), 201

    @app.get("/api/runs/<int:key>")
    def report(key):
        data = database.load(key)
        if data is None:
            abort(404)
        if "split" not in data:  # Read older snapshots without rewriting them.
            data["split"] = timing_split(data)
        return jsonify(data)

    @app.delete("/api/runs/<int:key>")
    def remove(key):
        if not database.delete(key):
            abort(404)
        return "", 204

    @app.delete("/api/runs")
    def clear():
        if request.headers.get("X-Confirm") != "clear":
            abort(400)
        return jsonify(deleted=database.delete())

    return app

app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)