"""The gnomon mark is the C1a "g" with a dial reading on every surface that shows the logo."""

import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# The quarter of the dial that reads in pink; only the C1a drawing has it.
READING = "M28 26V14.5A11.5 11.5 0 0 1 39.5 26z"
# The bowl and the stem with its tail.
BOWL = 'r="15"'
STEM = "M43 11v31"
# The two-triangle mark this one replaces.
OLD = "M32 8 L32 52"

SURFACES = [
    "dashboard/src/components/ds/Mark.tsx",
    "dashboard/src/app/icon.svg",
    "overrides/partials/logo.html",
    "docs/assets/gnomon-mark.svg",
    ".github/assets/gnomon-mark-light.svg",
    ".github/assets/gnomon-mark-dark.svg",
    "gnomon/output/profile/brand.py",
]
FAVICONS = ["dashboard/src/app/icon.svg", "docs/assets/gnomon-mark.svg"]
# Archived design handoffs and planning notes keep the history as it was.
ARCHIVES = ("docs/design/design-system-v2/", "docs/superpowers/")


def _read(rel: str) -> str:
    path = ROOT / rel
    return path.read_text(encoding="utf-8") if path.is_file() else ""


class BrandMarkTest(unittest.TestCase):
    def test_every_surface_draws_the_c1a_mark(self):
        for rel in SURFACES:
            with self.subTest(surface=rel):
                text = _read(rel)
                self.assertIn(READING, text)
                self.assertIn(BOWL, text)
                self.assertIn(STEM, text)

    def test_no_shipped_file_keeps_the_old_mark(self):
        files = subprocess.run(
            ["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True
        ).stdout.splitlines()
        offenders = []
        for rel in files:
            if rel.startswith(ARCHIVES) or rel == "tests/test_brand_mark.py":
                continue
            try:
                if OLD in (ROOT / rel).read_text(encoding="utf-8"):
                    offenders.append(rel)
            except (UnicodeDecodeError, FileNotFoundError, IsADirectoryError):
                continue
        self.assertEqual(offenders, [], "files still drawing the two-triangle mark")

    def test_favicons_switch_to_the_dark_pair(self):
        for rel in FAVICONS:
            with self.subTest(favicon=rel):
                text = _read(rel)
                self.assertIn("prefers-color-scheme: dark", text)
                self.assertIn("#E3E5E8", text)
                self.assertIn("#F4508A", text)

    def test_readme_files_use_the_light_and_dark_pairs(self):
        light = _read(".github/assets/gnomon-mark-light.svg")
        dark = _read(".github/assets/gnomon-mark-dark.svg")
        self.assertIn("#222831", light)
        self.assertIn("#EE1A64", light)
        self.assertIn("#E3E5E8", dark)
        self.assertIn("#F4508A", dark)


if __name__ == "__main__":
    unittest.main()

class SharePosterMarkTest(unittest.TestCase):
    """The profile's share card is drawn on a canvas, so it carries the mark as paths, not SVG."""

    def test_poster_draws_the_c1a_mark_on_its_light_card(self):
        from gnomon.output.profile import poster

        self.assertIn(f'new Path2D("{READING}")', poster.POSTER_JS)
        self.assertIn('new Path2D("M43 11v31c0 10-7 14-15 14-6 0-11-2-14-6")', poster.POSTER_JS)
        self.assertIn("ctx.arc(28, 26, 15, 0, Math.PI * 2)", poster.POSTER_JS)
        # The poster is always light, so the reading uses the light accent.
        self.assertEqual(poster._LIGHT_PALETTE["mark_accent"], "#EE1A64")
        self.assertNotIn("mark_shadow", poster._LIGHT_PALETTE)
        self.assertNotIn("P.mark_shadow", poster.POSTER_JS)
