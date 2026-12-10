"""Pre-scan Claude and Codex transcripts to resolve codex exec child rollouts."""

import json
import os
import re
import shlex
from dataclasses import dataclass
from datetime import datetime
from types import MappingProxyType


def _notification_tag(text, tag):
    match = re.search(rf"<{re.escape(tag)}>(.*?)</{re.escape(tag)}>", text or "", re.DOTALL)
    return match.group(1).strip() if match else None


def _timestamp(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return None


def _rows(fp):
    try:
        with open(fp, encoding="utf-8", errors="replace") as handle:
            for line in handle:
                try:
                    row = json.loads(line)
                except (ValueError, TypeError):
                    continue
                if isinstance(row, dict):
                    yield row
    except OSError:
        return


def _shell_tokens(command):
    try:
        lexer = shlex.shlex(command, posix=True, punctuation_chars=";&|")
        lexer.whitespace_split = True
        return list(lexer)
    except (TypeError, ValueError):
        return []


def _commands(command):
    tokens = _shell_tokens(command)
    segment = []
    for token in tokens + [";"]:
        if token and set(token) <= {";", "&", "|"}:
            if segment:
                yield segment
            segment = []
        else:
            segment.append(token)


def _codex_cwd(command, session_cwd):
    """Return a resolved target, None for no constraint, or False if unresolved."""
    tokens = _shell_tokens(command)
    for index, token in enumerate(tokens):
        if token == "codex" and index + 1 < len(tokens) and tokens[index + 1] == "exec":
            args = tokens[index + 2:]
            break
        if os.path.basename(token).endswith("lunax"):
            args = tokens[index + 1:]
            break
    else:
        return None
    target = None
    i = 0
    while i < len(args):
        arg = args[i]
        if arg in ("-C", "--cd") and i + 1 < len(args):
            target = args[i + 1]
            break
        if arg.startswith("--cd="):
            target = arg.split("=", 1)[1]
            break
        if arg.startswith("-C") and len(arg) > 2:
            target = arg[2:]
            break
        i += 1
    if target is None or target in ("$PWD", "${PWD}"):
        return os.path.normpath(os.path.abspath(session_cwd)) if session_cwd else None
    if "$" in target or "${" in target or not os.path.isabs(target):
        # Relative literal paths are resolved against the Claude session cwd.
        if "$" in target:
            return False
        if not session_cwd:
            return False
        target = os.path.join(session_cwd, target)
    return os.path.normpath(os.path.abspath(target))


@dataclass(frozen=True)
class CodexExecLinkIndex:
    children: object
    linked_calls: frozenset

    @classmethod
    def empty(cls):
        return cls(MappingProxyType({}), frozenset())


def build_codex_exec_link_index(sources, file_scan_since=None):
    """Link codex_exec rollouts to Claude Bash calls before any partition is observed."""
    calls = []
    rollouts = []
    for src, fp, fmt in sources:
        if file_scan_since is not None:
            try:
                if datetime.fromtimestamp(os.path.getmtime(fp)).astimezone() < file_scan_since:
                    continue
            except OSError:
                pass
        if fmt == "claude":
            per_tool = {}
            rows = list(_rows(fp))
            session_cwds = {row.get("sessionId"): row.get("cwd") for row in rows
                            if row.get("sessionId") and row.get("cwd")}
            for row in rows:
                sid = row.get("sessionId")
                ts = _timestamp(row.get("timestamp"))
                msg = row.get("message") or {}
                content = msg.get("content")
                if row.get("type") == "assistant" and isinstance(content, list):
                    for block in content:
                        if not isinstance(block, dict) or block.get("type") != "tool_use":
                            continue
                        if block.get("name") != "Bash":
                            continue
                        command = (block.get("input") or {}).get("command", "")
                        if not isinstance(command, str) or not _runs_codex_exec(command):
                            continue
                        target = _codex_cwd(command, row.get("cwd") or
                                            session_cwds.get(sid))
                        tuid = block.get("id")
                        if tuid and sid and ts:
                            call = {"sid": sid, "tuid": tuid, "start": ts, "end": ts,
                                    "cwd": target, "known": target is not None and target is not False}
                            calls.append(call)
                            per_tool[(sid, tuid)] = call
                if row.get("type") == "user":
                    if isinstance(content, list):
                        for block in content:
                            if isinstance(block, dict) and block.get("type") == "tool_result":
                                call = per_tool.get((sid, block.get("tool_use_id")))
                                if call and ts:
                                    call["end"] = max(call["end"], ts)
                    if (row.get("origin") or {}).get("kind") == "task-notification":
                        text = content if isinstance(content, str) else "\n".join(
                            b.get("text", "") for b in content or []
                            if isinstance(b, dict) and b.get("type") == "text")
                        tuid = _notification_tag(text, "tool-use-id")
                        call = per_tool.get((sid, tuid))
                        if call and ts:
                            call["end"] = max(call["end"], ts)
        elif fmt == "codex":
            meta = None
            for row in _rows(fp):
                if row.get("type") != "session_meta":
                    break
                p = row.get("payload") or {}
                if meta is None:
                    meta = {"id": p.get("id") or os.path.basename(fp).split(".")[0],
                            "originator": p.get("originator"), "cwd": p.get("cwd"),
                            "start": _timestamp(row.get("timestamp"))}
            if meta and meta["originator"] == "codex_exec" and meta["start"]:
                rollouts.append(meta)

    linked = {}
    linked_calls = set()
    for rollout in rollouts:
        eligible = [call for call in calls
                    if call["start"] <= rollout["start"] <= call["end"]
                    and (not call["known"] or (rollout["cwd"] and call["cwd"] == os.path.normpath(
                        os.path.abspath(rollout["cwd"]))))]
        if not eligible:
            continue
        call = min(eligible, key=lambda c: (-c["start"].timestamp(), c["sid"], c["tuid"]))
        linked[rollout["id"]] = (call["sid"], call["tuid"])
        linked_calls.add((call["sid"], call["tuid"]))
    return CodexExecLinkIndex(MappingProxyType(linked), frozenset(linked_calls))


_CODEX_EXEC_RX = re.compile(r"codex\s+exec\b")
_COMMAND_BOUNDARIES = "\n;&|(`"
# Words allowed between a command boundary and `codex exec`: assignments and launch
# prefixes such as `nohup`, `env`, `timeout 600`, `sh -c "`.
_LAUNCH_PREFIX_WORD = re.compile(
    r"[A-Za-z_][A-Za-z0-9_]*=\S*|nohup|exec|env|time|command|timeout|\d+[smh]?"
    r"|(?:ba|z)?sh|-l?c|[\"']")
_PREFIX_WINDOW = 300


def _runs_codex_exec(command):
    """True when a shell command launches `codex exec` (directly or via a lunax wrapper).

    shlex segmentation handles well-formed commands. For what shlex cannot tokenize
    (heredoc bodies with stray quotes, `nohup sh -c "..."`), each literal `codex exec`
    counts only when the text between it and the nearest command boundary (start, newline
    -- e.g. after a heredoc terminator -- a shell operator, a subshell) is made of launch
    prefixes. A `codex exec` that is only an argument (`pgrep -fl "codex exec"`) has
    other words in front of it and does not count. Linear in the command length."""
    if any(_codex_invocation(part) for part in _commands(command)):
        return True
    for match in _CODEX_EXEC_RX.finditer(command):
        head = command[max(0, match.start() - _PREFIX_WINDOW):match.start()]
        cut = max(head.rfind(char) for char in _COMMAND_BOUNDARIES)
        if cut < 0 and match.start() > _PREFIX_WINDOW:
            continue
        prefix = re.sub(r"\S*/$", "", head[cut + 1:])   # a path glued to `codex`
        words = prefix.replace('"', ' " ').replace("'", " ' ").split()
        if all(_LAUNCH_PREFIX_WORD.fullmatch(word) for word in words):
            return True
    return False


def _codex_invocation(tokens):
    if len(tokens) >= 2 and tokens[0] == "codex" and tokens[1] == "exec":
        return True
    head = tokens[0] if tokens else ""
    if os.path.basename(head).endswith("lunax"):
        return True
    if head == "env":
        for token in tokens[1:]:
            if "=" in token and not token.startswith("/"):
                continue
            return os.path.basename(token).endswith("lunax")
    return False
