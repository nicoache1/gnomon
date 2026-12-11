"""skills/metrics-version-diff: score one corpus with two gnomon versions and diff them."""
import importlib.util
import json
import os
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent.parent / "skills" / "metrics-version-diff" / "scripts" / "compare.py"


def _load():
    spec = importlib.util.spec_from_file_location("metrics_version_diff_compare", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _measure(contract, aq, craft_axes, by_source=None, gstack=None):
    return {
        "contract": contract, "aq": aq, "tier": "Elite" if aq >= 88 else "Advanced",
        "pillars": [
            {"name": "Breadth", "weight": 30, "score": 90.0, "not_applicable": [],
             "axes": [{"name": "Skill fluency", "weight": 22, "score": 22.0, "normalized": 1.0,
                       "signals": {"skills_total": 755}}]},
            {"name": "Craft", "weight": 35, "score": sum(a["score"] for a in craft_axes),
             "not_applicable": [], "axes": craft_axes},
        ],
        "gstack": gstack or {"Execution": 8.0},
        "by_source": by_source or {},
        "sessions": 500,
    }


def _axis(name, score, signals):
    return {"name": name, "weight": 35, "score": score, "normalized": score / 35,
            "signals": signals}


BASE = _measure("19:19:19", 85, [
    _axis("Verification", 17.3, {"review_skills_per_call": 0.0008, "test_coverage": 0.4}),
    _axis("Grounding", 20.0, {"planning_ratio": 0.86}),
], by_source={"claude": 84, "codex": 70}, gstack={"Execution": 8.0, "Planning": 9.0})
HEAD = _measure("21:21:21", 88, [
    _axis("Verification", 27.3, {"review_coverage": 0.30, "test_coverage": 0.86}),
    _axis("Compounding", 26.0, {"compounding_writes": 567}),
], by_source={"claude": 87, "gemini": 60}, gstack={"Execution": 8.0, "Planning": 9.3})


class ResolveSpecTest(unittest.TestCase):
    def test_a_bare_ref_points_at_the_gnomon_repository(self):
        compare = _load()
        self.assertEqual(compare.resolve_spec("dhaka/e39h6-09-metrics-research-skill"),
                         "git+https://github.com/xmartlabs/gnomon@dhaka/e39h6-09-metrics-research-skill")
        self.assertEqual(compare.resolve_spec("main"),
                         "git+https://github.com/xmartlabs/gnomon@main")

    def test_package_specs_urls_and_local_paths_pass_through(self):
        compare = _load()
        with tempfile.TemporaryDirectory() as checkout:
            for spec in ("gnomon-cli==0.5.0", "git+https://example.com/fork@x", checkout):
                with self.subTest(spec):
                    self.assertEqual(compare.resolve_spec(spec), spec)


class DiffTest(unittest.TestCase):
    def setUp(self):
        self.diff = _load().diff_measures(BASE, HEAD)

    def test_headline_contract_aq_and_tier(self):
        self.assertEqual(self.diff["contract"], {"base": "19:19:19", "head": "21:21:21"})
        self.assertEqual(self.diff["aq"], {"base": 85, "head": 88, "delta": 3})
        self.assertEqual(self.diff["tier"], {"base": "Advanced", "head": "Elite"})

    def test_axes_carry_status_and_aq_impact_sorted_by_size(self):
        axes = {(a["pillar"], a["name"]): a for a in self.diff["axes"]}
        self.assertEqual(axes[("Craft", "Grounding")]["status"], "removed")
        self.assertEqual(axes[("Craft", "Compounding")]["status"], "added")
        self.assertEqual(axes[("Breadth", "Skill fluency")]["status"], "same")
        verification = axes[("Craft", "Verification")]
        self.assertEqual(verification["status"], "changed")
        self.assertAlmostEqual(verification["delta"], 10.0)
        self.assertAlmostEqual(verification["aq_impact"], 3.5)  # 10 points x 35% pillar weight
        self.assertAlmostEqual(axes[("Craft", "Grounding")]["aq_impact"], -7.0)
        impacts = [abs(a["aq_impact"]) for a in self.diff["axes"]]
        self.assertEqual(impacts, sorted(impacts, reverse=True))

    def test_signals_report_changed_added_and_removed_keys(self):
        verification = next(a for a in self.diff["axes"] if a["name"] == "Verification")
        self.assertEqual(verification["signals"], {
            "changed": {"test_coverage": [0.4, 0.86]},
            "added": {"review_coverage": 0.30},
            "removed": {"review_skills_per_call": 0.0008},
        })

    def test_pillars_gstack_and_sources_line_up_by_name(self):
        craft = next(p for p in self.diff["pillars"] if p["name"] == "Craft")
        self.assertAlmostEqual(craft["delta"], 53.3 - 37.3)
        self.assertEqual(self.diff["gstack"]["Planning"]["delta"], 0.3)
        self.assertEqual(self.diff["by_source"]["claude"], {"base": 84, "head": 87, "delta": 3})
        self.assertEqual(self.diff["by_source"]["codex"], {"base": 70, "head": None, "delta": None})
        self.assertEqual(self.diff["by_source"]["gemini"], {"base": None, "head": 60, "delta": None})

    def test_markdown_names_both_contracts_and_every_moved_axis(self):
        text = _load().render_markdown(self.diff)
        self.assertIn("19:19:19 -> 21:21:21", text)
        self.assertIn("AQ 85 -> 88 (+3)", text)
        for name in ("Verification", "Grounding", "Compounding"):
            self.assertIn(name, text)
        self.assertNotIn("| Breadth | Skill fluency |", text)  # unchanged axes stay out of the table


    def test_a_signal_move_without_a_score_move_is_not_a_changed_axis(self):
        compare = _load()
        head = json.loads(json.dumps(BASE))
        head["pillars"][0]["axes"][0]["signals"] = {"skills_total": 700}
        diff = compare.diff_measures(BASE, head)
        skill = [a for a in diff["axes"] if a["name"] == "Skill fluency"][0]
        self.assertEqual(skill["status"], "signals")
        markdown = compare.render_markdown(diff)
        self.assertNotIn("| Breadth | Skill fluency |", markdown)
        self.assertIn("skills_total: 755 -> 700 (score unchanged)", markdown)

    def test_axes_separate_the_axis_weight_from_the_normalized_value(self):
        compare = _load()
        head = json.loads(json.dumps(BASE))
        head["pillars"][1]["axes"][0].update(weight=47, score=0.4 * 47, normalized=0.4)
        diff = compare.diff_measures(BASE, head)
        verification = [a for a in diff["axes"] if a["name"] == "Verification"][0]
        self.assertEqual(verification["weight"], {"base": 35, "head": 47, "delta": 12})
        self.assertEqual(verification["normalized"]["head"], 0.4)
        self.assertIn("| Craft | Verification | changed | 35 -> 47 | 0.494 -> 0.4 |",
                      compare.render_markdown(diff))


class RunTest(unittest.TestCase):
    def test_runs_both_versions_in_their_own_environment_and_writes_the_diff(self):
        compare = _load()
        calls = []

        def fake_runner(command, cwd, capture_output, text):
            calls.append((command, cwd))
            out = command[command.index("--out") + 1]
            os.makedirs(out, exist_ok=True)
            measure = BASE if "gnomon-cli==0.5.0" in command else HEAD
            with open(os.path.join(out, "measure.json"), "w") as fh:
                json.dump(measure, fh)
            return type("Done", (), {"returncode": 0, "stdout": "", "stderr": ""})()

        with tempfile.TemporaryDirectory() as out:
            diff = compare.run("gnomon-cli==0.5.0", "main", "2026-11-01", "2026-11-30", out,
                               runner=fake_runner)
            self.assertTrue(os.path.isfile(os.path.join(out, "diff.json")))
            self.assertTrue(os.path.isfile(os.path.join(out, "diff.md")))
        self.assertEqual(diff["aq"]["delta"], 3)
        self.assertEqual(len(calls), 2)
        for command, cwd in calls:
            self.assertEqual(command[:4], ["uv", "run", "--no-project", "--refresh"])
            self.assertIn("--with", command)
            self.assertEqual(command[command.index("python"):command.index("python") + 2],
                             ["python", "-I"])
            self.assertFalse(os.path.exists(os.path.join(cwd, "gnomon")))
        self.assertIn("git+https://github.com/xmartlabs/gnomon@main", calls[0][0] + calls[1][0])

    def test_a_failed_version_run_raises_with_its_error_output(self):
        compare = _load()

        def failing(command, cwd, capture_output, text):
            return type("Done", (), {"returncode": 2, "stdout": "",
                                     "stderr": "No solution found for gnomon-cli==9.9"})()

        with tempfile.TemporaryDirectory() as out:
            with self.assertRaises(RuntimeError) as raised:
                compare.run("gnomon-cli==9.9", "main", "2026-11-01", "2026-11-30", out,
                            runner=failing)
        self.assertIn("No solution found", str(raised.exception))


if __name__ == "__main__":
    unittest.main()
