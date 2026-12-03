import json
import tempfile
import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "levels"))
from validate_levels import validate


class LevelValidatorTests(unittest.TestCase):
    def sample(self):
        return {
            "id": "en-normal-000001", "language": "en", "difficulty": "normal",
            "version": 1, "status": "draft",
            "wheel": {"letters": list("STONE"), "min_word_length": 3},
            "grid": {"rows": 5, "cols": 5},
            "words": [
                {"id": "w1", "word": "STONE", "row": 0, "col": 0, "direction": "horizontal"},
                {"id": "w2", "word": "TON", "row": 0, "col": 1, "direction": "vertical"}
            ],
            "bonus_words": ["ONE"],
            "rewards": {"coins": 20, "perfect_bonus": 10},
            "metadata": {"pack": "en-normal-001", "editorial_review": False}
        }

    def test_valid_structure(self):
        self.assertEqual(validate(self.sample(), 1), [])

    def test_rejects_impossible_word(self):
        level = self.sample()
        level["words"][1]["word"] = "TREE"
        self.assertTrue(any("cannot be formed" in e for e in validate(level, 1)))

    def test_rejects_out_of_bounds(self):
        level = self.sample()
        level["words"][0]["col"] = 4
        self.assertTrue(any("exceeds grid bounds" in e for e in validate(level, 1)))


if __name__ == "__main__":
    unittest.main()
