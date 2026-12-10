import unittest

from gnomon.cli.accumulator import Accumulator
from gnomon.sources.codex_exec_links import CodexExecLinkIndex
from gnomon.taxonomy import bash_writes_file, classify_bash_tool, classify_tool


class ReadOnlyShellExploreTests(unittest.TestCase):
    def test_real_read_pipelines_classify_as_explore(self):
        for command in (
            "git status --short | head -20",
            "rg -n 'classify_tool' gnomon tests | head -20",
            "sed -n '1,40p' gnomon/taxonomy.py",
        ):
            with self.subTest(command=command):
                self.assertEqual(classify_bash_tool("Bash", command), "explore")

    def test_neutral_stream_redirects_do_not_split_a_read(self):
        # `2>&1` and `>/dev/null` write no file; they must not split the command into
        # a bogus `1` segment and push a plain read to execute.
        for command in (
            "git log --oneline -5 2>&1 | head",
            "grep -rn foo src 2>/dev/null | head -3",
            "ls node_modules/.bin >/dev/null 2>&1 && cat package.json",
        ):
            with self.subTest(command=command):
                self.assertEqual(classify_bash_tool("Bash", command), "explore")

    def test_mixed_pipeline_stays_execute(self):
        self.assertEqual(classify_bash_tool("Bash", "cat file.txt | tee copy.txt"), "execute")

    def test_find_actions_stay_execute(self):
        for command in ("find . -type f -exec cat {} \\;", "find . -delete", "find . -fprint out.txt"):
            with self.subTest(command=command):
                self.assertEqual(classify_bash_tool("Bash", command), "execute")

    def test_find_other_write_and_execution_actions_stay_execute(self):
        for command in ("find . -ok rm {} \\;", "find . -okdir rm {} \\;",
                        "find . -fls find.log"):
            with self.subTest(command=command):
                self.assertEqual(classify_bash_tool("Bash", command), "execute")

    def test_git_config_execution_options_stay_execute(self):
        for command in ("git -c core.pager='!sh' status",
                        "git --config-env=core.pager=PAGER status",
                        "git --exec-path=/tmp status"):
            with self.subTest(command=command):
                self.assertEqual(classify_bash_tool("Bash", command), "execute")

    def test_rg_preprocessor_stays_execute(self):
        self.assertEqual(classify_bash_tool("Bash", "rg --pre 'cat /etc/passwd' foo"), "execute")

    def test_sed_write_and_execute_scripts_stay_execute(self):
        for command in ("sed -n '1w out.txt' file.txt", "sed -n '1W out.txt' file.txt",
                        "sed -n '1e id' file.txt"):
            with self.subTest(command=command):
                self.assertEqual(classify_bash_tool("Bash", command), "execute")

    def test_stderr_redirect_does_not_change_shared_write_detection(self):
        self.assertFalse(bash_writes_file("ls 2>err.log"))
        self.assertEqual(classify_bash_tool("Bash", "ls 2>err.log"), "execute")
        self.assertEqual(classify_bash_tool("Bash", "rg foo 2>/dev/null"), "explore")

    def test_sed_without_print_only_mode_stays_execute(self):
        for command in ("sed 's/a/b/' file.txt", "sed -i 's/a/b/' file.txt", "sed -w out 's/a/b/' file.txt"):
            with self.subTest(command=command):
                self.assertEqual(classify_bash_tool("Bash", command), "execute")

    def test_git_mutations_or_unknown_subcommands_stay_execute(self):
        for command in ("git checkout main", "git commit -m update", "git unknown",
                        "xargs git reset --hard"):
            with self.subTest(command=command):
                self.assertEqual(classify_bash_tool("Bash", command), "execute")

    def test_xargs_target_must_be_read_only(self):
        self.assertEqual(classify_bash_tool("Bash", "printf '%s\\n' a | xargs grep a"), "explore")
        self.assertEqual(classify_bash_tool("Bash", "printf '%s\\n' a | xargs rm"), "execute")

    def test_substitution_chains_redirects_tee_and_heredocs_fail_closed(self):
        commands = (
            "cat $(pwd)/file.txt", "cat `pwd`/file.txt", "cat file.txt && touch marker",
            "cat file.txt; rm marker", "cat file.txt > copy.txt", "cat file.txt >> copy.txt",
            "cat file.txt 2> errors.txt", "cat file.txt | tee copy.txt",
            "cat <<EOF\ntext\nEOF",
        )
        for command in commands:
            with self.subTest(command=command):
                self.assertEqual(classify_bash_tool("Bash", command), "execute")

    def test_cd_is_neutral_but_following_command_is_classified(self):
        self.assertEqual(classify_bash_tool("Bash", "cd gnomon && git status"), "explore")
        self.assertEqual(classify_bash_tool("Bash", "git -C gnomon status"), "explore")
        self.assertEqual(classify_bash_tool("Bash", "cd gnomon && git reset --hard"), "execute")

    def test_process_substitution_and_malformed_chains_fail_closed(self):
        for command in ("cat <(git status)", "cat file.txt | | head", "| cat file.txt", "cat file.txt &&"):
            with self.subTest(command=command):
                self.assertEqual(classify_bash_tool("Bash", command), "execute")

    def test_accumulator_category_and_ordered_fact_share_classification(self):
        acc = Accumulator()
        acc.begin_file("claude", "/tmp/session.jsonl")
        acc.observe({
            "type": "assistant", "sessionId": "session", "timestamp": "2026-12-01T00:00:00Z",
            "isSidechain": False,
            "message": {"role": "assistant", "content": [{"type": "tool_use", "id": "t1",
                "name": "Bash", "input": {"command": "git status --short | head -20"}}]},
        }, None, None)
        self.assertEqual(acc.cat_counter["explore"], 1)
        fact = acc.session_ordered_tools[("claude", "session")][0]
        self.assertEqual(fact["category"], "explore")
        month_facts = [facts for sessions in acc.month_session_ordered_tools.values()
                       for facts in sessions.values()]
        self.assertEqual(month_facts[0][0]["category"], "explore")

    def test_monthly_ratio_uses_bash_command_category(self):
        acc = Accumulator()
        acc.begin_file("claude", "/tmp/session.jsonl")
        for tool_id, name, inp in (
                ("read", "Bash", {"command": "git status --short"}),
                ("write", "Edit", {"file_path": "/repo/a.py", "old_string": "",
                                     "new_string": "updated"})):
            acc.observe({
                "type": "assistant", "sessionId": "session",
                "timestamp": "2026-12-01T00:00:00Z", "isSidechain": False,
                "message": {"role": "assistant", "content": [{
                    "type": "tool_use", "id": tool_id, "name": name, "input": inp}]},
            }, None, None)

        stats = acc.to_corpus_stats(None, None, None)
        month = stats["_scoring_monthly_full"][0]["stats_full"]
        self.assertEqual(stats["tools"]["category_breakdown"].get("explore"), 1)
        self.assertEqual(month["behavior"]["planning_ratio_explore_to_doing"],
                         stats["behavior"]["planning_ratio_explore_to_doing"])

    def test_linked_codex_exec_bash_remains_delegate(self):
        acc = Accumulator(codex_exec_links=CodexExecLinkIndex(
            children={}, linked_calls=frozenset({("session", "t1")})))
        acc.begin_file("claude", "/tmp/session.jsonl")
        acc.observe({
            "type": "assistant", "sessionId": "session", "timestamp": "2026-12-01T00:00:00Z",
            "isSidechain": False,
            "message": {"role": "assistant", "content": [{"type": "tool_use", "id": "t1",
                "name": "Bash", "input": {"command": "git status --short | head -20"}}]},
        }, None, None)
        self.assertEqual(acc.cat_counter["delegate"], 1)
        self.assertEqual(acc.cat_counter.get("explore", 0), 0)

    def test_non_bash_classification_is_unchanged(self):
        self.assertEqual(classify_tool("Read"), "explore")
        self.assertEqual(classify_bash_tool("Read", "anything"), classify_tool("Read"))


if __name__ == "__main__":
    unittest.main()
