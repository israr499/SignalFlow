import tempfile
import unittest
from pathlib import Path
from app import create_app
from database import connection
from services.numerical import euler, estimate, search, trapezoid
from services.traffic import active_axis, period
from services.simulation import schedule

BASE = dict(n=42, e=28, s=36, w=22, rate=18, duration=180, min=10, max=60,
            yellow=3, fixed=25, name="Normal Traffic")


class SystemTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name)/"test.db"
        self.app = create_app(self.path)
        self.client = self.app.test_client()

    def test_inputs(self):
        for change in [dict(n=-1), dict(s=None), dict(w=True), dict(rate=0.1),
                       dict(duration=99999), dict(name="<script>"), dict(min=26),
                       dict(yellow=0), dict(max=10)]:
            r = self.client.post("/api/runs", json={"c": BASE|change})
            self.assertEqual(r.status_code, 422)
        self.assertEqual(self.client.get("/api/runs").json, [])

    def test_math(self):
        self.assertEqual(euler(5, 1, 3, .5), 4)
        self.assertEqual(euler(0, 0, 1), 0)
        self.assertEqual(trapezoid(1, 3, .5), 1)
        # 12 cars on the red approaches, no arrivals, ten seconds.
        c = BASE|dict(n=0, s=0, e=5, w=7, rate=0, duration=10)
        self.assertAlmostEqual(estimate(c, [25,25])["area"], 120)

    def test_conservation_and_phases(self):
        for c in (BASE, BASE|dict(rate=120,duration=900,n=500), BASE|dict(min=25)):
            g = search(c)["g"]
            self.assertEqual(period(c,g), 60)
            self.assertTrue(all(c["min"] <= t <= c["max"] for t in g))
            run = schedule(c, g)
            for s in run["samples"]:
                self.assertEqual(sum(s["q"])+s["served"], sum(s["total"]))
                self.assertGreaterEqual(min(s["q"]), 0)
            for j, lane in enumerate(run["lanes"]):
                prior = -10
                for car in lane["cars"]:
                    t = car["out"]
                    if t is None:
                        continue
                    self.assertEqual(active_axis(c,g,t), (j//2)%2)
                    self.assertGreaterEqual(t-prior, 2.39999)
                    prior = t

    def test_optimization(self):
        c = BASE|dict(n=12,e=84,s=9,w=68,rate=20)
        data = self.client.post("/api/optimize", json={"c":c}).json
        self.assertGreater(len(data["rows"]), 0)
        self.assertGreater(data["g"][1], data["g"][0])
        self.assertLess(data["score"], estimate(c,[25,25])["area"])
        self.assertAlmostEqual(data["score"],estimate(c,data["g"])["area"])

    def test_empty(self):
        c = BASE|dict(n=0,e=0,s=0,w=0,rate=0)
        self.assertEqual(self.client.post("/api/analysis",json={"c":c}).json["total"],0)
        delta = self.client.post("/api/compare",json={"c":c}).json["improvement"]
        self.assertEqual(delta,[None,None,None,None,0])

    def test_restart_and_delete(self):
        payload = dict(c=BASE,mode="optimized",avg=-1234)
        expected = self.client.post("/api/simulate",json=payload).json
        response = self.client.post("/api/runs",json=payload)
        self.assertEqual(response.status_code, 201)
        url = "/api/runs/"+str(response.json["id"])
        client = create_app(self.path).test_client()
        self.assertEqual(client.get(url).json,expected)
        self.assertGreater(client.get("/api/runs").json[0]["avg"],0)
        self.assertEqual(client.delete("/api/runs").status_code,400)
        self.assertEqual(client.delete(url).status_code,204)
        self.assertEqual(client.get(url).status_code,404)
        with self.app.app_context():
            for table in ("Traffic_Data","Simulation_Results","Signal_Timings"):
                self.assertEqual(connection().execute("SELECT COUNT(*) FROM "+table).fetchone()[0],0)

    def test_http_errors(self):
        self.assertEqual(self.client.post("/api/simulate", data="bad").status_code,415)
        self.assertEqual(self.client.post("/api/simulate", json=[]).status_code,400)
        self.assertEqual(self.client.get("/api/runs/12").status_code,404)
        self.assertEqual(self.client.post("/api/runs",json={"c":BASE},
            headers={"Sec-Fetch-Site":"cross-site"}).status_code,403)

    def test_before_after_timing(self):
        for c, expected in [(BASE, [33,17]), (BASE|dict(n=12,e=84,s=9,w=68,rate=20), [18,32]),
                             (BASE|dict(n=0,e=0,s=0,w=0,rate=0), [25,25])]:
            fixed = self.client.post("/api/simulate",json=dict(c=c)).json
            optimized = self.client.post("/api/simulate",json=dict(c=c,mode="optimized")).json
            self.assertEqual(fixed["run"]["g"], [25,25])
            self.assertEqual(fixed["split"], optimized["split"])
            self.assertEqual(fixed["split"]["g"], expected)
            self.assertEqual(optimized["run"]["g"], expected)
            self.assertAlmostEqual(fixed["split"]["before"], fixed["estimate"]["area"])
            self.assertAlmostEqual(fixed["split"]["after"], optimized["estimate"]["area"])
            self.assertLessEqual(fixed["split"]["after"],fixed["split"]["before"])

    def test_previous_reports(self):
        import database
        old = self.client.post("/api/simulate",json=dict(c=BASE)).json
        old.pop("split")
        with self.app.app_context():
            key = database.save(old)
            report = self.client.get(f"/api/runs/{key}").json
            self.assertEqual(report.pop("split")["g"], [33,17])
            self.assertEqual(report,old)
            self.assertNotIn("split",database.load(key))
