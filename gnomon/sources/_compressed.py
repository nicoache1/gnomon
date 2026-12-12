"""Open session files that agents store zstd-compressed (Codex ``*.jsonl.zst``).

The CLI has zero runtime dependencies, so decoding uses ``compression.zstd`` on
Python 3.14+ and falls back to the ``zstd`` command-line tool on older
interpreters. When neither exists, discovery skips the compressed files and
says so once instead of silently dropping them.
"""

import io
import shutil
import subprocess
import sys

ZSTD_SUFFIX = ".zst"

_warned_skipped = False


def _stdlib_zstd():
    try:
        from compression import zstd
    except ImportError:
        return None
    return zstd


def zstd_decoder_available():
    return _stdlib_zstd() is not None or shutil.which("zstd") is not None


def open_text(fp, encoding=None):
    """Open a session file for text reading, decompressing ``*.zst`` transparently.

    Plain files open exactly as before (``encoding`` defaults to the locale, the
    historical behavior). Compressed files are decoded as UTF-8, which is what
    Codex writes. Raises ``OSError`` when a compressed file cannot be decoded.
    """
    if not fp.endswith(ZSTD_SUFFIX):
        return open(fp, "r", encoding=encoding, errors="replace")
    # Decompress eagerly so a corrupt frame surfaces here as OSError, which every
    # caller already handles, rather than as a codec error mid-iteration.
    zstd = _stdlib_zstd()
    if zstd is not None:
        with open(fp, "rb") as fh:
            raw = fh.read()
        try:
            data = zstd.decompress(raw)
        except zstd.ZstdError as exc:
            raise OSError(f"cannot decompress {fp}: {exc}") from exc
    else:
        exe = shutil.which("zstd")
        if exe is None:
            raise OSError(f"no zstd decoder available for {fp}")
        result = subprocess.run([exe, "-dcq", fp], capture_output=True, check=False)
        if result.returncode != 0:
            raise OSError(f"cannot decompress {fp}: "
                          f"{result.stderr.decode('utf-8', errors='replace').strip()}")
        data = result.stdout
    return io.StringIO(data.decode("utf-8", errors="replace"))


def warn_skipped_once(count, label):
    """Tell the user, once per process, that compressed sessions were not read."""
    global _warned_skipped
    if not count or _warned_skipped:
        return
    _warned_skipped = True
    print(f"  warning: {count} compressed {label} sessions skipped -- "
          "install the zstd command-line tool or use Python 3.14+ to include them",
          file=sys.stderr)
