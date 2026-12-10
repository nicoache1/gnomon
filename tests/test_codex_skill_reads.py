import unittest
from gnomon.cli.accumulator import Accumulator


class TestCodexSkillReads(unittest.TestCase):
    def _count(self, commands):
        acc = Accumulator()
        acc.begin_file("codex", "/tmp/skills.jsonl")
        for i, command in enumerate(commands):
            acc.observe({"type": "assistant", "sessionId": "s", "timestamp": f"2026-12-03T12:00:{i:02d}Z",
                         "message": {"role": "assistant", "model": "gpt-5", "content": [
                             {"type": "tool_use", "id": f"c{i}", "name": "Bash",
                              "input": {"command": command}}]}}, None, None)
        acc._flush_pending_skills()
        return dict(acc.skill_counter)

    def test_shell_skill_read_is_once_per_session_and_visible(self):
        commands = ["cat .agents/skills/review-comments/SKILL.md .claude/skills/review-comments/SKILL.md",
                    "sed -n '1,5p' .agents/skills/review-comments/SKILL.md",
                    "cat .agents/skills/review-comments/SKILL.md >/dev/null",
                    "git diff --check -- .claude/skills/review-ingest/SKILL.md"]
        self.assertEqual(self._count(commands), {"review-comments": 1})
