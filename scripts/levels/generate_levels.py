#!/usr/bin/env python3
"""Generate deterministic crossword-style levels from an approved word list.

Input: one normalized word per line (UTF-8). This tool creates DRAFT levels only.
It never invents words and never marks generated content as approved.
"""
from __future__ import annotations

import argparse
import collections
import json
import random
import re
import sys
from pathlib import Path

LANGS = {"ru", "uk", "en"}
DIFFICULTIES = {"normal", "expert"}
WORD_RE = re.compile(r"^[\w]+$", re.UNICODE)


def load_words(path: Path, min_len: int, max_len: int) -> list[str]:
    words = set()
    for raw in path.read_text(encoding="utf-8-sig").splitlines():
        word = raw.strip().upper().replace("Ё", "Е")
        if not word or word.startswith("#"):
            continue
        if not WORD_RE.fullmatch(word) or not word.isalpha():
            continue
        if min_len <= len(word) <= max_len:
            words.add(word)
    return sorted(words)


def fits_wheel(word: str, wheel: str) -> bool:
    wc = collections.Counter(wheel)
    return all(n <= wc[ch] for ch, n in collections.Counter(word).items())


def can_place(word: str, row: int, col: int, direction: str,
              cells: dict[tuple[int, int], str]) -> bool:
    dr, dc = (0, 1) if direction == "horizontal" else (1, 0)
    overlaps = 0
    for i, ch in enumerate(word):
        pos = (row + dr * i, col + dc * i)
        old = cells.get(pos)
        if old is not None:
            if old != ch:
                return False
            overlaps += 1
    return overlaps > 0


def place_words(words: list[str]) -> list[dict] | None:
    """Greedily build a connected crossword; every later word must cross."""
    if len(words) < 2:
        return None
    first = words[0]
    placements = [{"word": first, "row": 0, "col": 0,
                   "direction": "horizontal"}]
    cells = {(0, i): ch for i, ch in enumerate(first)}
    used = {first}

    for word in words[1:]:
        found = None
        # Try both orientations against all existing placed words.
        for p in placements:
            pdr, pdc = (0, 1) if p["direction"] == "horizontal" else (1, 0)
            for pi, pch in enumerate(p["word"]):
                for wi, wch in enumerate(word):
                    if pch != wch:
                        continue
                    direction = "vertical" if p["direction"] == "horizontal" else "horizontal"
                    dr, dc = (0, 1) if direction == "horizontal" else (1, 0)
                    row = p["row"] + pdr * pi - dr * wi
                    col = p["col"] + pdc * pi - dc * wi
                    if can_place(word, row, col, direction, cells):
                        found = {"word": word, "row": row, "col": col,
                                 "direction": direction}
                        break
                if found:
                    break
            if found:
                break
        if found:
            placements.append(found)
            used.add(word)
            dr, dc = (0, 1) if found["direction"] == "horizontal" else (1, 0)
            for i, ch in enumerate(word):
                cells[(found["row"] + dr * i, found["col"] + dc * i)] = ch

    if len(placements) < 2:
        return None

    min_r = min(r for r, _ in cells)
    min_c = min(c for _, c in cells)
    max_r = max(r for r, _ in cells)
    max_c = max(c for _, c in cells)
    if max_r - min_r + 1 > 20 or max_c - min_c + 1 > 20:
        return None

    for p in placements:
        p["row"] -= min_r
        p["col"] -= min_c
    return placements


def make_level(language: str, difficulty: str, number: int,
               wheel: str, placements: list[dict], bonus_words: list[str]) -> dict:
    max_row = max(p["row"] + (len(p["word"]) - 1 if p["direction"] == "vertical" else 0)
                  for p in placements)
    max_col = max(p["col"] + (len(p["word"]) - 1 if p["direction"] == "horizontal" else 0)
                  for p in placements)
    return {
        "id": f"{language}-{difficulty}-{number:06d}",
        "language": language,
        "difficulty": difficulty,
        "version": 1,
        "status": "draft",
        "wheel": {"letters": list(wheel), "min_word_length": 3},
        "grid": {"rows": max_row + 1, "cols": max_col + 1},
        "words": [
            {"id": f"w{i}", "word": p["word"], "row": p["row"],
             "col": p["col"], "direction": p["direction"]}
            for i, p in enumerate(placements, 1)
        ],
        "bonus_words": bonus_words,
        "rewards": {"coins": 20, "perfect_bonus": 10},
        "metadata": {"pack": f"{language}-{difficulty}-001", "editorial_review": False}
    }


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--language", required=True, choices=sorted(LANGS))
    ap.add_argument("--difficulty", default="normal", choices=sorted(DIFFICULTIES))
    ap.add_argument("--wordlist", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--count", type=int, default=1000)
    ap.add_argument("--seed", type=int, default=20261203)
    ap.add_argument("--min-length", type=int, default=3)
    ap.add_argument("--max-length", type=int, default=8)
    ap.add_argument("--min-words", type=int, default=3)
    args = ap.parse_args()

    if args.count < 1 or args.min_words < 2:
        ap.error("--count must be positive and --min-words at least 2")

    words = load_words(args.wordlist, args.min_length, args.max_length)
    if len(words) < args.min_words:
        print(f"Not enough valid words: {len(words)}", file=sys.stderr)
        return 2

    rng = random.Random(args.seed)
    seeds = words[:]
    rng.shuffle(seeds)
    seen = set()
    levels = []
    for seed_word in seeds:
        wheel = seed_word
        candidates = [w for w in words if w != seed_word and fits_wheel(w, wheel)]
        if len(candidates) < args.min_words - 1:
            continue
        rng.shuffle(candidates)
        # Prefer a compact, varied set; placement routine keeps only words that cross.
        chosen = [seed_word] + candidates[:min(18, max(args.min_words * 3, 8))]
        chosen.sort(key=lambda w: (-len(w), w))
        placements = place_words(chosen)
        if not placements or len(placements) < args.min_words:
            continue
        placed_words = [p["word"] for p in placements]
        fingerprint = (language_key(args.language), args.difficulty,
                       "".join(sorted(wheel)), tuple(sorted(placed_words)))
        if fingerprint in seen:
            continue
        seen.add(fingerprint)
        bonus = [w for w in candidates if w not in placed_words][:12]
        levels.append(make_level(args.language, args.difficulty, len(levels) + 1,
                                 wheel, placements, bonus))
        if len(levels) >= args.count:
            break

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text("\n".join(json.dumps(x, ensure_ascii=False) for x in levels) + "\n",
                        encoding="utf-8")
    print(f"Created {len(levels)} DRAFT levels at {args.out}")
    if len(levels) < args.count:
        print("WARNING: requested count not reached. Add a larger, curated word list; do not lower quality checks.",
              file=sys.stderr)
        return 1
    return 0


def language_key(language: str) -> str:
    return language


if __name__ == "__main__":
    raise SystemExit(main())
