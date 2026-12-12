"""Codex stores older rollouts zstd-compressed (rollout-*.jsonl.zst) and moves
archived threads to ~/.codex/archived_sessions. Both must still be read, or whole
months of Codex work silently vanish from the profile."""

import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from gnomon.sources import _compressed, discovery, iter_events  # noqa: E402
from gnomon.sources.codex_exec_links import _rows  # noqa: E402


ROLLOUT = [
    {"type": "session_meta", "timestamp": "2026-10-10T11:00:00Z",
     "payload": {"id": "sess-1", "cwd": "/x", "originator": "codex_cli_rs"}},
    {"type": "turn_context", "timestamp": "2026-10-10T11:00:01Z",
     "payload": {"model": "gpt-5.4"}},
    {"type": "response_item", "timestamp": "2026-10-10T11:00:02Z",
     "payload": {"type": "message", "role": "user",
                 "content": [{"type": "input_text", "text": "fix the parser"}]}},
    {"type": "response_item", "timestamp": "2026-10-10T11:00:03Z",
     "payload": {"type": "message", "role": "assistant",
                 "content": [{"type": "output_text", "text": "done"}]}},
]


def _stdlib_zstd():
    try:
        from compression import zstd
    except ImportError:
        return None
    return zstd


def _can_compress():
    return _stdlib_zstd() is not None or shutil.which("zstd") is not None


def _write_rollout(path, rows, compressed):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = ("\n".join(json.dumps(r) for r in rows) + "\n").encode("utf-8")
    if not compressed:
        with open(path, "wb") as fh:
            fh.write(data)
        return
    zstd = _stdlib_zstd()
    if zstd is not None:
        with open(path, "wb") as fh:
            fh.write(zstd.compress(data))
        return
    subprocess.run([shutil.which("zstd"), "-q", "-o", path, "-"],
                   input=data, check=True)


class CodexCompressedRolloutTests(unittest.TestCase):
    def setUp(self):
        self.home = tempfile.mkdtemp(prefix="gnomon-codex-zst-")
        self.addCleanup(shutil.rmtree, self.home, ignore_errors=True)
        self.sessions = os.path.join(self.home, "sessions")
        self.archived = os.path.join(self.home, "archived_sessions")
        _compressed._warned_skipped = False
        self.addCleanup(setattr, _compressed, "_warned_skipped", False)

    def _discover(self):
        with mock.patch.object(discovery, "CODEX_DIR", self.sessions):
            return [fp for src, fp, fmt in discovery.discover_sources(["codex"])
                    if src == "codex" and fmt == "codex"]

    @unittest.skipUnless(_can_compress(), "needs Python 3.14+ or the zstd CLI")
    def test_discovers_compressed_and_archived_rollouts(self):
        day = os.path.join(self.sessions, "2026", "10", "10")
        plain = os.path.join(day, "rollout-2026-10-10T11-00-00-aaa.jsonl")
        packed = os.path.join(day, "rollout-2026-10-10T12-00-00-bbb.jsonl.zst")
        archived = os.path.join(self.archived, "rollout-2026-10-11T09-00-00-ccc.jsonl.zst")
        for path, compressed in ((plain, False), (packed, True), (archived, True)):
            _write_rollout(path, ROLLOUT, compressed)

        self.assertEqual(sorted(self._discover()), sorted([plain, packed, archived]))

    @unittest.skipUnless(_can_compress(), "needs Python 3.14+ or the zstd CLI")
    def test_same_rollout_in_plain_and_compressed_form_counts_once(self):
        day = os.path.join(self.sessions, "2026", "10", "10")
        plain = os.path.join(day, "rollout-2026-10-10T11-00-00-aaa.jsonl")
        _write_rollout(plain, ROLLOUT, compressed=False)
        _write_rollout(plain + ".zst", ROLLOUT, compressed=True)
        _write_rollout(os.path.join(self.archived, os.path.basename(plain) + ".zst"),
                       ROLLOUT, compressed=True)

        self.assertEqual(self._discover(), [plain])

    @unittest.skipUnless(_can_compress(), "needs Python 3.14+ or the zstd CLI")
    def test_compressed_rollout_yields_the_same_events_as_plain(self):
        day = os.path.join(self.sessions, "2026", "10", "10")
        plain = os.path.join(day, "rollout-a.jsonl")
        packed = os.path.join(day, "rollout-b.jsonl.zst")
        _write_rollout(plain, ROLLOUT, compressed=False)
        _write_rollout(packed, ROLLOUT, compressed=True)

        plain_events = list(iter_events(plain, "codex"))
        packed_events = list(iter_events(packed, "codex"))
        self.assertTrue(plain_events)
        for ev in plain_events + packed_events:
            ev.pop("sessionId", None)
        self.assertEqual(packed_events, plain_events)
        self.assertEqual(list(_rows(packed)), ROLLOUT)

    def test_compressed_rollouts_are_skipped_with_a_warning_without_a_decoder(self):
        day = os.path.join(self.sessions, "2026", "10", "10")
        plain = os.path.join(day, "rollout-a.jsonl")
        _write_rollout(plain, ROLLOUT, compressed=False)
        # Content is irrelevant here: without a decoder the file is never opened.
        os.makedirs(day, exist_ok=True)
        for name in ("rollout-b.jsonl.zst", "rollout-c.jsonl.zst"):
            with open(os.path.join(day, name), "wb") as fh:
                fh.write(b"\x28\xb5\x2f\xfd")

        err = io.StringIO()
        with mock.patch.object(_compressed, "zstd_decoder_available", return_value=False), \
                contextlib.redirect_stderr(err):
            found = self._discover()
            self._discover()

        self.assertEqual(found, [plain])
        self.assertEqual(err.getvalue().count("warning:"), 1)
        self.assertIn("2 compressed Codex sessions skipped", err.getvalue())


if __name__ == "__main__":
    unittest.main()
