import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts" / "levels"))
from audit_wordlist import audit


class WordlistAuditTests(unittest.TestCase):
    def test_english_accepts_ascii_words_and_rejects_other_scripts(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "words.txt"
            source.write_text("stone\nAPPLE\nслово\nstone\n", encoding="utf-8")
            words, rejected, duplicates = audit(source, "en", 3, 12)
            self.assertEqual(words, ["APPLE", "STONE"])
            self.assertEqual(duplicates, 1)
            self.assertEqual(sum(x["reason"] == "wrong_language_alphabet" for x in rejected), 1)

    def test_ukrainian_specific_letters_are_allowed(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "words.txt"
            source.write_text("ЇЖАК\nҐАНОК\nЄДНІСТЬ\n", encoding="utf-8")
            words, rejected, _ = audit(source, "uk", 3, 12)
            self.assertEqual(len(words), 3)
            self.assertEqual(rejected, [])

    def test_russian_rejects_ukrainian_specific_letters(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "words.txt"
            source.write_text("СЛОВО\nЇЖАК\n", encoding="utf-8")
            words, rejected, _ = audit(source, "ru", 3, 12)
            self.assertEqual(words, ["СЛОВО"])
            self.assertEqual(rejected[0]["reason"], "wrong_language_alphabet")


if __name__ == "__main__":
    unittest.main()
