"""A review skill the developer types as a slash command is a review.

Claude Code records a typed `/code-review` as a user row with `<command-name>`, then the
skill body as an `isMeta` row, then assistant turns carrying `attributionSkill`. There is
no Skill tool call, so review coverage must read the turn attribution, the same way
planning already does (`_fact_plan_skill`)."""
import json
import os
import tempfile
import unittest

from gnomon.cli.local import _accumulate

SID, CWD = "typed-review", "/repo"


def _row(ts, content, role="assistant", **extra):
    message = {"role": role, "content": content}
    if role == "assistant":
        message["model"] = "claude-opus-4"
    row = {"type": role, "sessionId": SID, "timestamp": ts, "cwd": CWD,
           "isSidechain": False, "message": message}
    row.update(extra)
    return row


def _edit(ts, tool_id, path):
    return _row(ts, [{"type": "tool_use", "id": tool_id, "name": "Edit",
                      "input": {"file_path": path, "old_string": "a", "new_string": "b"}}])


def _typed_skill(ts, skill):
    """The two user rows Claude Code writes when the developer types `/<skill>`."""
    return [
        _row(ts, "<command-message>{0}</command-message>\n<command-name>/{0}</command-name>"
             .format(skill), role="user"),
        _row(ts, [{"type": "text",
                   "text": "Base directory for this skill: /home/me/.claude/skills/" + skill}],
             role="user", isMeta=True),
    ]


def _attributed_read(ts, tool_id, skill):
    return _row(ts, [{"type": "tool_use", "id": tool_id, "name": "Bash",
                      "input": {"command": "git diff"}}], attributionSkill=skill)


def _session(skill, review_before_last_write=False):
    opening = [_row("2026-06-01T12:00:00Z", "fix the parser", role="user"),
               _edit("2026-06-01T12:00:01Z", "edit-1", "/repo/src/a.py")]
    review = _typed_skill("2026-06-01T12:00:02Z", skill) + [
        _attributed_read("2026-06-01T12:00:03Z", "diff-1", skill)]
    if review_before_last_write:
        return opening + review + [_edit("2026-06-01T12:00:04Z", "edit-2", "/repo/src/b.py")]
    return (opening + [_edit("2026-06-01T12:00:02Z", "edit-2", "/repo/src/b.py")]
            + _typed_skill("2026-06-01T12:00:03Z", skill)
            + [_attributed_read("2026-06-01T12:00:04Z", "diff-1", skill)])


class TestTypedReviewCommand(unittest.TestCase):
    def _behavior(self, rows):
        with tempfile.TemporaryDirectory() as root:
            path = os.path.join(root, "claude.jsonl")
            with open(path, "w", encoding="utf-8") as fh:
                fh.writelines(json.dumps(row) + "\n" for row in rows)
            stats, _ = _accumulate([("claude", path, "claude")], None, None, None, False,
                                   verbose=False)
        return stats["behavior"]

    def test_a_typed_review_skill_after_the_last_write_covers_the_session(self):
        behavior = self._behavior(_session("code-review"))
        self.assertEqual(behavior["eligible_change_sessions"], 1)
        self.assertEqual(behavior["review_covered_change_sessions"], 1)

    def test_a_typed_skill_that_is_not_a_review_does_not(self):
        behavior = self._behavior(_session("writing-docs"))
        self.assertEqual(behavior["eligible_change_sessions"], 1)
        self.assertEqual(behavior["review_covered_change_sessions"], 0)

    def test_a_typed_review_before_the_last_write_still_does_not(self):
        behavior = self._behavior(_session("code-review", review_before_last_write=True))
        self.assertEqual(behavior["eligible_change_sessions"], 1)
        self.assertEqual(behavior["review_covered_change_sessions"], 0)


if __name__ == "__main__":
    unittest.main()
