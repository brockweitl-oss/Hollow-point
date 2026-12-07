"""Verify runtime atlas bounds and that every character pose has visible pixels."""
from pathlib import Path
import json
from PIL import Image

GAME = Path(__file__).resolve().parents[2] / "game"


def manifest(name, field):
    source = (GAME / "js" / name).read_text(encoding="utf-8")
    return json.loads(source.split(field + "=", 1)[1].strip().rstrip(";"))


def main():
    data = manifest("anim_manifest.js", "HP.animData")
    packed = manifest("anim_sheets.js", "HP.animSheets")
    views = {}
    for character, clips in data["chars"].items():
        for key, clip in clips.items():
            sheet, x, y, w, h = packed["at"][character + "_" + key]
            views.setdefault(sheet, []).append((character, key, clip, x, y, w, h))

    poses = 0
    for i, name in enumerate(packed["files"]):
        with Image.open(GAME / "assets" / "sheets" / name) as sheet:
            if max(sheet.size) >= 4096:
                raise ValueError(f"{name} exceeds the mobile sheet budget: {sheet.size}")
            alpha = sheet.convert("RGBA").getchannel("A")
            for character, key, clip, x, y, width, height in views[i]:
                if x < 0 or y < 0 or x + width > sheet.width or y + height > sheet.height:
                    raise ValueError(f"{character}.{key} extends beyond {name}")
                for direction, row in enumerate(clip["r"]):
                    w, h, _, _, offset = row
                    if w * clip["n"] > width or offset < 0 or offset + h > height:
                        raise ValueError(f"{character}.{key} row {direction} exceeds its atlas")
                    for frame in range(clip["n"]):
                        left, top = x + w * frame, y + offset
                        if alpha.crop((left, top, left + w, top + h)).getbbox() is None:
                            raise ValueError(f"Invisible pose: {character}.{key} facing {direction} frame {frame}")
                        poses += 1
    print(f"{len(packed['files'])} sheets, {len(packed['at'])} atlases, {poses} visible poses")


if __name__ == "__main__":
    main()
