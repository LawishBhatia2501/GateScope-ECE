"""Deterministic marking. Marks are accumulated as integer thirds."""

import re
from decimal import Decimal, InvalidOperation
from pathlib import Path

from .papers import load_questions

ROOT = Path(__file__).resolve().parents[1]
QUESTIONS = {q["id"]: q for q in load_questions()}
PAPERS = {}
for q in QUESTIONS.values():
    if "paper" in q:
        PAPERS.setdefault(q["paper"], []).append(q["id"])
CATALOG = [
    {k: v for k, v in q.items() if k not in {"answer", "why", "key"}}
    for q in QUESTIONS.values()
]


def valid(q, value):
    if value == "":
        return True
    if q["kind"] == "NAT":
        if not re.fullmatch(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?", value):
            return False
        try:
            return abs(Decimal(value).as_tuple().exponent) <= 308
        except InvalidOperation:
            return False
    return (
        (len(value) == 1 or q["kind"] == "MSQ")
        and set(value) <= set("ABCD")
        and len(set(value)) == len(value)
    )


def grade(q, value):
    answer = q["answer"]
    thirds = 3 * q["marks"]
    if answer == "MTA":
        result = "bonus"
    elif not value:
        result, thirds = "blank", 0
    else:

        def matches(option):
            if q["kind"] == "NAT":
                bounds = option.split(" to ")
                return Decimal(bounds[0]) <= Decimal(value) <= Decimal(bounds[-1])
            return set(option) == set(value)

        ok = any(matches(option) for option in answer.split(" OR "))
        result = "correct" if ok else "wrong"
        if not ok:
            thirds = -q["marks"] if q["kind"] == "MCQ" and not q.get("requires") else 0
    return {
        "result": result,
        "thirds": thirds,
        "answer": answer,
        "why": q.get("why"),
        "key": q.get("key"),
    }


def complete(attempt, now):
    items = {i: grade(QUESTIONS[i], attempt["answers"].get(i, "")) for i in attempt["ids"]}
    for ident, verdict in items.items():
        first = QUESTIONS[ident].get("requires")
        if not first:
            continue
        if first in items and items[first]["result"] not in ("correct", "bonus"):
            verdict.update(
                result="blocked",
                thirds=0,
                why="The first linked question must be correct for this answer to earn marks.",
            )
    attempt.update(
        revealed=items,
        score=round(sum(x["thirds"] for x in items.values()) / 3, 2),
        maximum=sum(QUESTIONS[i]["marks"] for i in items),
        finished=min(now, attempt["end"] or now),
    )
    return attempt
