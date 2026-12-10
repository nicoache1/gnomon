import unittest

from gnomon.cli.accumulator import aggregate_ordered


class TestPlanningPracticeChangeSessions(unittest.TestCase):
    def test_odd_task_written_before_first_code_write_counts_for_eligible_session(self):
        facts = [
            {"name": "Write", "target": "/repo/odd/tasks/plan.md", "cwd": "/repo",
             "order": 1, "file_class": "other", "loc": 20, "plan_file": False},
            {"name": "Edit", "target": "/repo/src/a.py", "cwd": "/repo",
             "order": 2, "file_class": "code", "loc": 90},
            {"name": "Edit", "target": "/repo/src/b.py", "cwd": "/repo",
             "order": 3, "file_class": "code", "loc": 10},
        ]

        result = aggregate_ordered([facts])

        self.assertEqual(result["eligible"], 1)
        self.assertEqual(result["planning_practice"], 1)

    def test_existing_planning_signal_counts_with_eligible_change_session(self):
        facts = [
            {"name": "Edit", "target": "/repo/src/a.py", "cwd": "/repo",
             "order": 1, "file_class": "code", "loc": 90,
             "_session_group_key": ("claude", "s1")},
            {"name": "Edit", "target": "/repo/src/b.py", "cwd": "/repo",
             "order": 2, "file_class": "code", "loc": 10,
             "_session_group_key": ("claude", "s1")},
        ]

        result = aggregate_ordered([facts], planning_session_keys={("claude", "s1")})

        self.assertEqual(result["planning_practice"], 1)

    def test_odd_task_written_after_first_code_write_does_not_count(self):
        facts = [
            {"name": "Edit", "target": "/repo/src/a.py", "cwd": "/repo",
             "order": 1, "file_class": "code", "loc": 90},
            {"name": "Edit", "target": "/repo/src/b.py", "cwd": "/repo",
             "order": 2, "file_class": "code", "loc": 10},
            {"name": "Write", "target": "/repo/odd/tasks/plan.md", "cwd": "/repo",
             "order": 3, "file_class": "other", "loc": 20, "plan_file": False},
        ]

        result = aggregate_ordered([facts])

        self.assertEqual(result["planning_practice"], 0)


if __name__ == "__main__":
    unittest.main()
