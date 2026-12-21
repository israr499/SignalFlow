"""Atomic SQLite persistence. Each request owns its connection."""
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
import zlib
from flask import current_app, g


def connection():
    if "db" not in g:
        g.db = sqlite3.connect(current_app.config["DATABASE"], timeout=10)
        g.db.execute("PRAGMA foreign_keys=ON")
    return g.db


def init(app):
    @app.teardown_appcontext
    def close(_error):
        db = g.pop("db", None)
        if db is not None:
            db.close()

    with app.app_context():
        connection().executescript(Path(__file__).with_name("schema.sql").read_text())


def save(data):
    c, greens = data["run"]["c"], data["run"]["g"]
    total, average, peak, served, cycle = data["comparison"]["chosen"]
    snapshot = zlib.compress(json.dumps(data, separators=(",", ":"), allow_nan=False).encode())
    with connection() as db:
        row = db.execute("""INSERT INTO Traffic_Data
            (North_Vehicles,South_Vehicles,East_Vehicles,West_Vehicles,Date_Time,Configuration)
            VALUES(?,?,?,?,?,?)""", (c["n"],c["s"],c["e"],c["w"],
                                     datetime.now(timezone.utc).isoformat(),json.dumps(c)))
        key = row.lastrowid
        db.execute("""INSERT INTO Signal_Timings
          (Traffic_ID,North_South_Green_Time,East_West_Green_Time,Yellow_Time,Cycle_Time)
          VALUES(?,?,?,?,?)""", (key,*greens,c["yellow"],cycle))
        db.execute("""INSERT INTO Simulation_Results
          (Traffic_ID,Total_Waiting_Time,Average_Waiting_Time,Maximum_Queue_Length,
           Throughput,Optimization_Status,Snapshot) VALUES(?,?,?,?,?,?,?)""",
                   (key,total,average,peak,served,data["mode"],snapshot))
    return key


def history():
    rows = connection().execute("""SELECT Traffic_ID, Date_Time, Configuration,
        North_South_Green_Time, East_West_Green_Time, Average_Waiting_Time, Optimization_Status
        FROM Traffic_Data JOIN Signal_Timings USING(Traffic_ID)
        JOIN Simulation_Results USING(Traffic_ID) ORDER BY Traffic_ID DESC""")
    return [dict(id=k, date=date, c=json.loads(c), g=[ns,ew], avg=avg, mode=mode)
            for k,date,c,ns,ew,avg,mode in rows]


def load(key):
    row = connection().execute("SELECT Snapshot FROM Simulation_Results WHERE Traffic_ID=?",
                               (key,)).fetchone()
    return json.loads(zlib.decompress(row[0])) if row else None


def delete(key=None):
    with connection() as db:
        if key is None:
            return db.execute("DELETE FROM Traffic_Data").rowcount
        return db.execute("DELETE FROM Traffic_Data WHERE Traffic_ID=?", (key,)).rowcount
