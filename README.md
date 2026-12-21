# SignalFlow

Smart Traffic Signal Optimization System Using Numerical Methods

## Start on Windows

Extract the entire ZIP to a writable folder. Install Python 3.10 or later if needed. Double-click Start-SignalFlow.bat. The first launch creates a local virtual environment and installs Flask from requirements.txt using your internet connection. Keep the console open while using the app. The launcher opens http://127.0.0.1:5000 in your browser. Stop with Ctrl+C.

Alternatively run these PowerShell commands from the extracted folder containing app.py.

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

## Ubuntu or WSL2

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000 after starting the server. If port 5000 is occupied, for example by your student management project, run the following command inside the virtual environment and visit http://127.0.0.1:5050 instead.

```bash
python -m flask --app app:create_app run --port 5050
```

## Green time comparison and appearance

On Overview and Traffic Simulation, scroll below the intersection. Before is the fixed plan. After is the recommendation computed for the same initial counts and arrival rate. Apply optimized timing starts a new run, and Use fixed timing restores the baseline. Both buttons reset the playback clock. The model estimates queue area with fractional vehicles. The full simulation measures waiting for individual vehicles. Their percentage changes may differ.

Use the sun or moon button in the header, or open Settings and choose Appearance. The theme persists in the current browser. Switching themes keeps the running scenario and playback position.

To keep previous history when installing in a fresh directory, stop the previous application and copy its instance/signalflow.db into the new instance folder before first launch. Create the instance folder if needed. Keep a backup of the original database.

## Classroom walkthrough

1. Choose New scenario and Unequal Traffic Distribution. Start the run.
2. On Traffic Simulation select Present or press P. The header shows current queues, selected split, cleared vehicles, mean delay and time remaining. Use the speed selector or drag the timeline to inspect clearance. Escape exits the presentation.
3. With default fixed timing the first green ends at 25 s. Yellow lasts three seconds, followed by two seconds of all red. East–West begins at 30 s.
4. Open Signal Optimization and choose Optimize timing. Inspect the split and compare both schedules on Performance Comparison. Numerical Analysis shows the equations and step tables.
5. Open Reports & Analytics. Save run stores the entire modeled horizon, even if animation is paused. CSV and print use the same data. Open Simulation History to reload the stored report or replay its original vehicle schedule. Completed playback also saves automatically unless disabled in Settings.

## Model and assumptions

- Each approach has two straight-through lanes. All roads share an arrival rate in vehicles per minute per approach. Arrivals are uniformly spaced, with leftover fractional arrivals carried forward. Initial counts and arrival rate are editable. Density is a proxy relative to 100 cars per approach, not field measurements.
- services/traffic.py validates inputs, computes demand and tracks the two compatible green phases. Every yellow is followed by a two-second all-red interval.
- services/numerical.py applies forward Euler at h = 1 second. Each road has a saturation rate of 2 / 2.4 vehicles per second. Service scales with the fraction of each step under green. Queues are clamped at zero. Trapezoidal integration of total queue gives vehicle-seconds of estimated waiting.
- Golden-section search minimizes estimated wait over green splits with a fixed budget of twice the fixed green duration. The search interval respects both directions' green limits. It stops at 0.1 second width and checks boundaries, adjacent integers and the baseline. The objective can have multiple minima. No global optimum or positive improvement is guaranteed.
- services/simulation.py generates the actual discrete schedule with 0.1-second ticks, startup offsets of 0.7 and 1.3 seconds, at least 0.6 seconds of approach time for new arrivals, and a minimum 2.4 seconds per lane between departures. Cars entering under green can finish crossing during clearance. Waiting is accumulated while queued. Mean wait divides total queue time by all vehicles received, including those still queued. Throughput counts stop-line releases. Peak queue is the largest individual road queue. Reports compare the discrete runs, so they can differ from the fractional queue estimates.
- static/js/api.js requests backend results. JavaScript renders the schedule, charts, controls, phase indicators, printable reports and CSV. No browser-side optimization or synthetic history is used.

## Storage and scope

For a single local operator. Keep the server on loopback. The operator profile is illustrative. There is no account login or password collection. The Users table is reserved for optional future accounts. The other three tables are linked using Traffic_ID. The database is created at instance/signalflow.db. Close the app before copying this file for backup. Saved reports include compressed snapshots, enabling replay without recomputation. The database starts empty. The previous static preview has separate browser storage.

## JSON API

POST requests use JSON with a scenario in c and optional mode of fixed or optimized. Supported fields are shown below.

```json
{"c":{"name":"Custom","n":12,"e":84,"s":9,"w":68,"rate":20,"duration":180,"fixed":25,"min":10,"max":60,"yellow":3},"mode":"optimized"}
```

| Method | Path | Result |
|---|---|---|
| POST | /api/analysis | Initial demand and congestion |
| POST | /api/optimize | Green split and iteration trace |
| POST | /api/compare | Fixed and searched metrics with percentage changes |
| POST | /api/simulate | Timelines, measurements, comparison and numerical steps |
| POST | /api/runs | Recalculate and persist a validated run |
| GET | /api/runs | Saved run summaries |
| GET | /api/runs/1 | Full stored report for the requested ID |
| DELETE | /api/runs/1 | Delete the selected run |
| DELETE | /api/runs | Clear history with X-Confirm header set to clear |

## Tests

Run inside the activated environment.

```bash
python -m unittest discover -s tests -v
```

For optional JavaScript integration tests, run the dedicated temporary server with the following command. Use Node 22.12 or newer in a second terminal to run `node tests/views.mjs`. The test creates and deletes one record in the test database. Node is unnecessary for normal use.

```bash
python -c "from app import create_app; create_app('instance/test.db').run(port=5051)"
```
