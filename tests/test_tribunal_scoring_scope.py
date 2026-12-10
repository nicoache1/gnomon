import json
import os
import tempfile
import unittest
from types import MappingProxyType

from gnomon.cli.accumulator import Accumulator
from gnomon.cli.local import _accumulate, _source_session_ids
from gnomon.sources.codex_exec_links import CodexExecLinkIndex
from tests.test_codex_exec_workers import _codex_rows


def _write_native_children(root, count):
    """One rollout file per native thread_spawn Codex child (not a codex exec worker)."""
    sources = []
    for i in range(count):
        rows = _codex_rows(originator="codex_cli_rs", native_parent="parent-thread",
                           started=f"2026-06-01T12:0{i}:05Z")
        rows[0]["payload"]["id"] = f"native-{i}"
        path = os.path.join(root, f"native-{i}.jsonl")
        with open(path, "w", encoding="utf-8") as fh:
            fh.writelines(json.dumps(row) + "\n" for row in rows)
        sources.append(("codex", path, "codex"))
    return sources


class TestPreflightMatchesScoringSessions(unittest.TestCase):
    def test_preflight_counts_native_subagent_sessions_like_scoring(self):
        with tempfile.TemporaryDirectory() as root:
            sources = _write_native_children(root, 3)
            preflight = _source_session_ids(sources, None, None, {})
            result = _accumulate(sources, None, None, {}, False, verbose=False)
        stats = result[0] if isinstance(result, tuple) else result
        scored = stats["corpus"]["sources"]["codex"]["sessions"]
        self.assertEqual(scored, 3)
        self.assertEqual(len(preflight.get("codex", ())), scored)


def _edit_then_test(acc, sid, src, linked=False):
    acc.begin_file(src, f"/tmp/{sid}.jsonl")
    for i, name in enumerate(("Edit", "Edit", "Bash")):
        inp = ({"file_path": f"/r/{i}.py", "new_string": "x", "old_string": ""}
               if name == "Edit" else {"command": "python3 -m pytest"})
        acc.observe({"type": "assistant", "sessionId": sid, "isSidechain": linked,
                     "cwd": "/r", "timestamp": f"2026-12-03T12:00:0{i}Z",
                     "message": {"role": "assistant", "model": "gpt-5", "content": [
                         {"type": "tool_use", "id": f"{sid}-{i}", "name": name,
                          "input": inp}]}}, None, None)


def _month_eligible(monthly):
    return {entry["month"]: entry["stats_full"]["behavior"]["eligible_change_sessions"]
            for entry in monthly}


class TestPerSourceMonthlyExcludesLinkedChildren(unittest.TestCase):
    def test_codex_month_slice_drops_linked_child_buckets(self):
        links = CodexExecLinkIndex(MappingProxyType({"child": ("parent", "call")}),
                                   frozenset({("parent", "call")}))
        acc = Accumulator(codex_exec_links=links)
        _edit_then_test(acc, "child", "codex", linked=True)
        corpus = acc.to_monthly(None, False, False)
        self.assertEqual(_month_eligible(corpus), {"2026-12": 1})
        monthly = acc.to_source_stats("codex", None, None)["_scoring_monthly_full"]
        self.assertEqual(_month_eligible(monthly), {"2026-12": 0})

    def test_non_codex_month_slice_keeps_linked_child_buckets(self):
        links = CodexExecLinkIndex(MappingProxyType({"child": ("parent", "call")}),
                                   frozenset({("parent", "call")}))
        acc = Accumulator(codex_exec_links=links)
        _edit_then_test(acc, "child", "codex", linked=True)
        acc.begin_file("claude", "/tmp/parent.jsonl")
        monthly = acc.to_source_stats("claude", None, None)["_scoring_monthly_full"]
        self.assertEqual(_month_eligible(monthly), {"2026-12": 1})


class TestPlanSkillShellReads(unittest.TestCase):
    PATH = "~/.claude/skills/writing-plans/SKILL.md"

    def _plan(self, command):
        return Accumulator._fact_plan_skill("Bash", {"command": command}, {})

    def test_cat_of_planning_skill_counts(self):
        self.assertTrue(self._plan(f"cat {self.PATH}"))

    def test_git_diff_of_planning_skill_does_not_count(self):
        self.assertFalse(self._plan(f"git diff {self.PATH}"))

    def test_redirect_into_planning_skill_does_not_count(self):
        self.assertFalse(self._plan(f"cat draft.md > {self.PATH}"))

    def test_grep_of_planning_skill_does_not_count(self):
        self.assertFalse(self._plan(f"grep -n Steps {self.PATH}"))



def _codex_skill_read(acc, sid, ts, *, sidechain):
    acc.observe({"type": "assistant", "sessionId": sid, "isSidechain": sidechain,
                 "cwd": "/r", "timestamp": ts,
                 "message": {"role": "assistant", "model": "gpt-5", "content": [
                     {"type": "tool_use", "id": f"{sid}-{ts}", "name": "Bash",
                      "input": {"command": "cat ~/.codex/skills/writing-plans/SKILL.md"}}]}},
                None, None)


class TestRepeatShellSkillReadKeepsPlanningSignal(unittest.TestCase):
    def test_later_eligible_read_still_credits_planning(self):
        acc = Accumulator()
        acc.begin_file("codex", "/tmp/s.jsonl")
        _codex_skill_read(acc, "s", "2026-12-03T12:00:00Z", sidechain=True)
        _codex_skill_read(acc, "s", "2026-12-03T12:00:05Z", sidechain=False)
        self.assertIn(("codex", "s"), acc.planning_skill_sessions)
        self.assertEqual(acc.skill_counter["writing-plans"], 1)

    def test_two_eligible_reads_count_once(self):
        acc = Accumulator()
        acc.begin_file("codex", "/tmp/s.jsonl")
        _codex_skill_read(acc, "s", "2026-12-03T12:00:00Z", sidechain=False)
        _codex_skill_read(acc, "s", "2026-12-03T12:00:05Z", sidechain=False)
        self.assertIn(("codex", "s"), acc.planning_skill_sessions)
        self.assertEqual(acc.skill_counter["writing-plans"], 1)


if __name__ == "__main__":
    unittest.main()
