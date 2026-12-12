"""Prepare floor linework and long partition traces from the supplied architect PDF."""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
import pypdfium2


def partition_rectangles(rgb):
    crop = rgb[185:945, 332:1350].astype(np.int16)
    gray = crop.mean(axis=2)
    mask = (65 < gray) & (gray < 180) & ((crop.max(axis=2) - crop.min(axis=2)) < 36)
    rectangles = []
    for transposed, lines in ((False, mask), (True, mask.T)):
        used = np.zeros(lines.shape, dtype=bool)
        for y in range(1, lines.shape[0] - 2):
            solid = lines[y - 1] & lines[y] & lines[y + 1] & ~used[y]
            bounds = np.flatnonzero(np.diff(np.pad(solid.astype(np.int8), (1, 1))))
            for left, right in bounds.reshape(-1, 2):
                if not 15 <= right - left <= 110:
                    continue
                top, bottom = y - 1, y + 2
                center = slice(left + 2, right - 2)
                while top > 0 and lines[top - 1, center].mean() > .9:
                    top -= 1
                while bottom < lines.shape[0] and lines[bottom, center].mean() > .9:
                    bottom += 1
                used[top:bottom, left:right] = True
                if 3 <= bottom - top <= 6:
                    rectangles.append(
                        [top + 332, left + 185, bottom + 332, right + 185] if transposed
                        else [left + 332, top + 185, right + 332, bottom + 185]
                    )
    return rectangles


parser = argparse.ArgumentParser()
parser.add_argument("pdf", type=Path)
args = parser.parse_args()
data = Path(__file__).resolve().parent / "data"
linework = data / "residence-plan-lines"
linework.mkdir(exist_ok=True)
partitions = {}

with pypdfium2.PdfDocument(args.pdf) as document:
    for number in range(2, 15):
        page = document[number - 1]
        pixels = page.render(scale=1800 / page.get_width()).to_pil().convert("RGB")
        if 9 <= number <= 13:
            partitions[number] = partition_rectangles(np.asarray(pixels))

        # Clip the plan viewport and remove revision marks and colored callouts.
        crop = pixels.crop((188, 140, 1388, 1140))
        rgb = np.asarray(crop, dtype=np.float32)
        alpha = np.minimum((255 - rgb.mean(axis=2)) * .64, 150)
        alpha[(rgb.max(axis=2) - rgb.min(axis=2)) > 70] = 0
        alpha[alpha < 36] = 0
        ink = Image.new("RGBA", crop.size, (44, 55, 62, 0))
        ink.putalpha(Image.fromarray((np.round(alpha / 8) * 8).astype(np.uint8)))
        ink.save(linework / f"sheet-{number:02}.png", optimize=True)
        page.close()

(data / "max-residence-plan-partitions.json").write_text(
    json.dumps(partitions, separators=(",", ":"), default=int) + "\n", encoding="utf-8"
)
