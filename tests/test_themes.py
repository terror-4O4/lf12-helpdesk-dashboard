"""Farb-Themes: alle 6 Varianten vollständig und lesbar (WCAG-Kontrast), siehe frontend/css/themes.css."""

import re
import unittest
from pathlib import Path

CSS = (Path(__file__).resolve().parents[1] / "frontend" / "css" / "themes.css").read_text(encoding="utf-8")
THEMES = {f"{f}-{m}": dict(re.findall(r"--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6});", block))
          for f, m, block in re.findall(r':root\[data-farbe="(\w+)"\]\[data-modus="(\w+)"\]\s*\{([^}]*)\}', CSS)}

# Vordergrund, Hintergrund, Mindestkontrast (4,5:1 Text, 3:1 große Schrift und Markierungen)
PAARE = [
    ("text", "flaeche", 4.5), ("text", "hg", 4.5), ("text-2", "flaeche", 4.5), ("text-3", "flaeche", 4.5),
    ("text-2", "flaeche-2", 4.5), ("akzent", "flaeche", 4.5), ("akzent-text", "akzent-flaeche", 4.5),
    ("leiste-text", "leiste", 4.5), ("leiste-text-2", "leiste", 4.5), ("leiste-akzent", "leiste-2", 3.0),
    ("ki", "flaeche", 4.5), ("ki", "ki-hg", 4.5), ("auf-kraeftig", "ki-kraeftig", 4.5),
    ("rot", "flaeche", 3.0), ("gruen-text", "flaeche", 4.5), ("tuerkis", "flaeche", 4.5),
]


def leuchtdichte(farbe: str) -> float:
    kanal = [int(farbe[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in kanal]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def kontrast(a: str, b: str) -> float:
    hell, dunkel = sorted((leuchtdichte(a), leuchtdichte(b)), reverse=True)
    return (hell + 0.05) / (dunkel + 0.05)


class ThemeTest(unittest.TestCase):
    def test_sechs_themes_mit_gleichen_tokens(self):
        self.assertEqual(sorted(THEMES), sorted(f"{f}-{m}" for f in ("kohle", "galaxie", "aqua") for m in ("hell", "dunkel")))
        namen = {frozenset(t) for t in THEMES.values()}
        self.assertEqual(len(namen), 1, "Jedes Theme braucht dieselben Tokens")

    def test_kontrast_in_jedem_theme(self):
        for name, t in THEMES.items():
            for vorne, hinten, soll in PAARE:
                with self.subTest(theme=name, paar=f"{vorne}/{hinten}"):
                    self.assertGreaterEqual(round(kontrast(t[vorne], t[hinten]), 2), soll)

    def test_vorgegebene_palettenfarben_sind_enthalten(self):
        vorgabe = {"kohle": {"#21232E", "#105BFF", "#FE8500"}, "galaxie": {"#F0F0F0", "#573EFF", "#FF6AD3"},
                   "aqua": {"#74FFED", "#171F44", "#FE81D1"}}
        for farbe, werte in vorgabe.items():
            genutzt = {w.upper() for m in ("hell", "dunkel") for w in THEMES[f"{farbe}-{m}"].values()}
            self.assertLessEqual(werte, genutzt, farbe)


if __name__ == "__main__":
    unittest.main()
