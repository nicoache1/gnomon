"""S11: a `review-*` skill counts as verification only in a session that changed code.

HR performance evaluations (`review-performance`, ...) edit markdown; code reviews
(`review-readability`, ...) run beside code changes. Other review skills (`code-review`,
`*-review`, `verify`) keep counting everywhere, with no allow-list to maintain."""

import unittest

import paxel
from gnomon.analysis.metrics import verification_review_uses
from tests.test_gnomon import _sample_stats
from tests.test_smoke import _claude_turn, _run_claude_transcript

KEY = "review_skills_without_code_change"


def _skill_turn(sid, ts, skill):
    rows = _claude_turn(sid, ts, tool="Skill", prompt=f"run {skill}")
    for row in rows:
        for part in (row.get("message") or {}).get("content") or []:
            if isinstance(part, dict) and part.get("type") == "tool_use":
                part["input"] = {"skill": skill}
    return rows


def _verification(stats):
    aq = paxel.compute_aq(stats)
    craft = next(p for p in aq["pillars"] if p["name"] == "Craft")
    return next(a for a in craft["axes"] if a["name"] == "Verification")


class TestReviewSkillsCodeGate(unittest.TestCase):
    def _stats(self):
        rows = []
        rows += _claude_turn("code", "2026-03-02T10:00:00.000Z", tool="Edit",
                             file_path="/Users/demo/proj/a.py", new_string="x\ny")
        rows += _skill_turn("code", "2026-03-02T10:01:00.000Z", "review-readability")
        rows += _claude_turn("hr", "2026-03-03T10:00:00.000Z", tool="Edit",
                             file_path="/Users/demo/proj/notes.md", new_string="eval")
        rows += _skill_turn("hr", "2026-03-03T10:01:00.000Z", "review-performance")
        rows += _skill_turn("hr", "2026-03-03T10:02:00.000Z", "code-review")
        return _run_claude_transcript(self, rows)

    def test_review_prefix_skill_outside_code_sessions_is_not_verification(self):
        stats = self._stats()
        self.assertEqual(stats["behavior"][KEY], 1)
        # review-readability (code session) + code-review (not a review-* skill).
        self.assertEqual(verification_review_uses(stats["stack"]["skills_all"],
                                                  stats["behavior"]), 2)
        # Breadth still sees every skill use.
        self.assertEqual(stats["stack"]["skills_total"], 3)

    def test_wire_blocks_carry_the_gate(self):
        stats = self._stats()
        block = paxel.build_summary(stats)["scoring_inputs_by_source"]["claude"]
        self.assertEqual(block["window"]["behavior"][KEY], 1)
        march = next(m for m in block["monthly"] if m["month"] == "2026-03")
        self.assertEqual(march["behavior"][KEY], 1)

    def test_session_crossing_a_month_keeps_its_code_change(self):
        rows = _claude_turn("long", "2026-03-31T12:00:00.000Z", tool="Edit",
                            file_path="/Users/demo/proj/a.py", new_string="x")
        rows += _skill_turn("long", "2026-04-01T12:00:00.000Z", "review-readability")
        stats = _run_claude_transcript(self, rows)
        block = paxel.build_summary(stats)["scoring_inputs_by_source"]["claude"]
        april = next(m for m in block["monthly"] if m["month"] == "2026-04")
        self.assertEqual(april["behavior"][KEY], 0)

    def test_aq_verification_subtracts_the_gated_uses(self):
        stats = _sample_stats()
        stats["stack"]["skills_all"] = [("review-performance", 40), ("code-review", 30)]
        stats["stack"]["top_skills"] = stats["stack"]["skills_all"]
        stats["behavior"][KEY] = 40
        self.assertEqual(_verification(stats)["signals"]["review_skills"], 30)

    def test_payload_without_the_field_keeps_the_name_only_count(self):
        stats = _sample_stats()
        stats["stack"]["skills_all"] = [("review-performance", 40), ("code-review", 30)]
        stats["stack"]["top_skills"] = stats["stack"]["skills_all"]
        stats["behavior"].pop(KEY, None)
        self.assertEqual(_verification(stats)["signals"]["review_skills"], 70)


if __name__ == "__main__":
    unittest.main()
