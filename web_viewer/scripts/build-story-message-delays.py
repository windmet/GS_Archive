"""Recover omitted TextCommandData.endTime for the installed story corpus.

Run with Python + UnityPy from the checkout. Only timing numbers are published.
Keys are source path and zero-based command_end, never a merged step number.
"""
import json
import math
from pathlib import Path

import UnityPy

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT.parent / "RAW/asset"
OUTPUT = ROOT / "src/core/story-runtime/storyMessageDelays.json"


def collect():
    commands = {}
    for path in sorted((ROOT / "public/data/compiled").rglob("*.json")):
        raw = path.read_bytes()
        if b'"talk"' not in raw and b'"talk_stamp"' not in raw:
            continue
        data = json.loads(raw)
        for step in data.get("steps", []) if isinstance(data, dict) else []:
            evidence = step.get("evidence") or {}
            part = evidence.get("source_part_id")
            if not part or step["type"] not in ("talk", "talk_stamp"):
                continue
            key = (evidence["source_file"].removeprefix("assets/resources/"), evidence["command_end"])
            kind = "talk_text" if step["type"] == "talk" else "talk_stamp"
            value = (step["stamp"]["raw_id"] if kind == "talk_stamp"
                     else step["dialogue"]["source_text"])
            if commands.setdefault(key, (kind, value)) != (kind, value):
                raise ValueError(f"Conflicting commands at {key}")
    return commands


def build(commands):
    bundles = {p.stem.removeprefix("scenario_"): p for p in ASSETS.glob("scenario_*.unity3d")}
    sources = set()
    for source, _ in commands:
        prefix = Path(source).stem.removeprefix("scenario_")
        while prefix and prefix not in bundles:
            prefix = prefix.rpartition("_")[0]
        sources.add(bundles[prefix])
    wanted = {key[0] for key in commands}
    result = {}
    for path in sorted(sources):
        env = UnityPy.load(str(path))
        for source, obj in env.container.items():
            if obj.type.name != "TextAsset":
                continue
            part = source.removeprefix("assets/resources/")
            if part not in wanted:
                continue
            for index, command in enumerate(json.loads(obj.read().m_Script)["Command"]):
                expected = commands.get((part, index))
                if not expected:
                    continue
                # A bundle can contain same-name TextAssets for different idols.
                values = command["Values"]
                if command["Type"] != expected[0] or values[1] != expected[1]:
                    continue
                seconds = float(values[3]) if len(values) > 3 and values[3] else -1
                if not math.isfinite(seconds):
                    raise ValueError(f"Invalid duration at {part} {index}")
                ms = round(seconds * 1000) if seconds >= 0 else -1
                if result.setdefault(part, {}).setdefault(index, ms) != ms:
                    raise ValueError(f"Conflicting delays at {part} {index}")
    if not result or sum(map(len, result.values())) != len(commands):
        missing = [key for key in commands if key[1] not in result.get(key[0], {})]
        raise ValueError(f"{len(missing)} unmatched messages: {missing[:5]}")
    return result


if __name__ == "__main__":
    delays = build(collect())
    rows = [f'  "{part}": {json.dumps(delays[part], separators=(",", ":"))}' for part in sorted(delays)]
    OUTPUT.write_text("{\n" + ",\n".join(rows) + "\n}\n", encoding="utf-8", newline="\n")
    print(len(rows), "parts,", sum(map(len, delays.values())), "messages")
