#!/usr/bin/env python3
"""Validate JSONL level packs. Standard library only."""
from __future__ import annotations

import argparse
import collections
import json
import re
import sys
from pathlib import Path

ID_RE = re.compile(r"^(ru|uk|en)-(normal|expert)-[0-9]{6}$")


def fail(errors: list[str], message: str) -> None:
    errors.append(message)


def validate(level: dict, line_no: int) -> list[str]:
    errors = []
    prefix = f"line {line_no}: "
    required = {"id", "language", "difficulty", "version", "status",
                "wheel", "grid", "words", "bonus_words", "rewards", "metadata"}
    missing = required - set(level)
    if missing:
        return [prefix + f"missing fields {sorted(missing)}"]
    if not ID_RE.fullmatch(str(level["id"])):
        fail(errors, prefix + "invalid level id")
    if level["language"] not in {"ru", "uk", "en"}:
        fail(errors, prefix + "unsupported language")
    if level["difficulty"] not in {"normal", "expert"}:
        fail(errors, prefix + "unsupported difficulty")
    if level["status"] not in {"draft", "review", "approved"}:
        fail(errors, prefix + "invalid status")

    wheel = level["wheel"].get("letters", [])
    if not isinstance(wheel, list) or not 3 <= len(wheel) <= 12 or any(
        not isinstance(ch, str) or len(ch) != 1 for ch in wheel
    ):
        fail(errors, prefix + "wheel must contain 3-12 single-character letters")
        wheel = []
    wheel_counts = collections.Counter(wheel)

    grid = level["grid"]
    rows, cols = grid.get("rows", 0), grid.get("cols", 0)
    if not (isinstance(rows, int) and isinstance(cols, int) and 1 <= rows <= 20 and 1 <= cols <= 20):
        fail(errors, prefix + "grid dimensions must be 1..20")
        rows, cols = 0, 0

    cells = {}
    word_ids, main_words = set(), set()
    for word in level["words"]:
        wid, value = word.get("id"), word.get("word", "")
        if not wid or wid in word_ids:
            fail(errors, prefix + f"duplicate/empty word id {wid!r}")
        word_ids.add(wid)
        if not isinstance(value, str) or len(value) < level["wheel"].get("min_word_length", 3):
            fail(errors, prefix + f"invalid word {value!r}")
            continue
        if value in main_words:
            fail(errors, prefix + f"duplicate main word {value}")
        main_words.add(value)
        if not all(collections.Counter(value)[c] <= wheel_counts[c] for c in collections.Counter(value)):
            fail(errors, prefix + f"{value} cannot be formed from wheel letters")
        direction = word.get("direction")
        if direction not in {"horizontal", "vertical"}:
            fail(errors, prefix + f"invalid direction for {value}")
            continue
        row, col = word.get("row"), word.get("col")
        if not isinstance(row, int) or not isinstance(col, int) or row < 0 or col < 0:
            fail(errors, prefix + f"invalid coordinates for {value}")
            continue
        dr, dc = (0, 1) if direction == "horizontal" else (1, 0)
        for i, ch in enumerate(value):
            pos = (row + dr * i, col + dc * i)
            if pos[0] >= rows or pos[1] >= cols:
                fail(errors, prefix + f"{value} exceeds grid bounds")
                break
            if pos in cells and cells[pos] != ch:
                fail(errors, prefix + f"crossing conflict at {pos}")
            cells[pos] = ch

    if len(main_words) < 2:
        fail(errors, prefix + "at least two main words required")
    bonus = level["bonus_words"]
    if len(bonus) != len(set(bonus)):
        fail(errors, prefix + "duplicate bonus words")
    if set(bonus) & main_words:
        fail(errors, prefix + "bonus word duplicates a main word")
    for value in bonus:
        if not all(collections.Counter(value)[c] <= wheel_counts[c] for c in collections.Counter(value)):
            fail(errors, prefix + f"bonus word {value} cannot be formed from wheel letters")
    return errors


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("file", type=Path, help="JSONL level pack")
    ap.add_argument("--require-approved", action="store_true")
    args = ap.parse_args()
    ids, fingerprints = set(), set()
    errors, count = [], 0
    for line_no, raw in enumerate(args.file.read_text(encoding="utf-8").splitlines(), 1):
        if not raw.strip():
            continue
        count += 1
        try:
            level = json.loads(raw)
        except json.JSONDecodeError as exc:
            errors.append(f"line {line_no}: invalid JSON: {exc}")
            continue
        errors.extend(validate(level, line_no))
        if args.require_approved and level.get("status") != "approved":
            errors.append(f"line {line_no}: level is not approved")
        lid = level.get("id")
        if lid in ids:
            errors.append(f"line {line_no}: duplicate level id {lid}")
        ids.add(lid)
        words = tuple(sorted(w.get("word", "") for w in level.get("words", [])))
        fp = (level.get("language"), level.get("difficulty"),
              tuple(sorted(level.get("wheel", {}).get("letters", []))), words)
        if fp in fingerprints:
            errors.append(f"line {line_no}: duplicate level fingerprint")
        fingerprints.add(fp)

    if errors:
        print("\n".join(errors[:200]), file=sys.stderr)
        print(f"FAILED: {len(errors)} issue(s), {count} level(s) checked", file=sys.stderr)
        return 1
    print(f"OK: {count} level(s) validated. Note: dictionary correctness and editorial quality require separate review.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
