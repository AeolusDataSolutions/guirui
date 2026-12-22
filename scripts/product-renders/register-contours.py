"""Pair the approved laser strokes with the denser homepage elevation paths."""
import math
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

# Laser stroke index by terrain path, in the same elevation and tracing direction.
# The two halves of the 1200 m stroke at the wordmark share a map endpoint.
STROKES = {2: 0, 6: 1, 8: 2, 9: 3, 11: 4, 15: 5, 16: 6, 17: 8, 18: 7,
           21: 9, 22: 10, 23: 11, 24: 12, 25: 14, 27: 13, 28: 15, 29: 16, 30: 17}


def points(path):
    return [(float(x), float(y)) for x, y in re.findall(r"([\d.]+),([\d.]+)", path)]


def register(flat, engraved):
    # Minimum total squared distance, preserving order. Each map vertex can
    # stay on the current engraved vertex or advance to the next one.
    costs = [math.dist(flat[0], engraved[0])**2] + [math.inf] * (len(engraved) - 1)
    prev = []
    for point in flat[1:]:
        step = [0] + [int(costs[j-1] < costs[j]) for j in range(1, len(costs))]
        costs = [costs[j-step[j]] + math.dist(point, p)**2 for j, p in enumerate(engraved)]
        prev.append(step)
    assert math.isfinite(costs[-1])
    j = len(engraved) - 1
    result = []
    for step in reversed(prev):
        result.append(engraved[j])
        j -= step[j]
    assert j == 0
    return [engraved[0], *reversed(result)]


master = ET.parse(sys.argv[1]).find(".//*[@id='TERRAIN_CENTERLINE']")
target = Path(__file__).resolve().parents[2] / "apps/storefront/public/images/guirui/fanjing-landscape.svg"
source = target.read_text()
paths = re.findall(r'<path data-elevation-m="(\d+)" d="([^"]+)"', source)
if len(paths) == 32:
    elevation, line = paths[15]
    vertices = line.split()
    paths[15:16] = [(elevation, " ".join(vertices[:31])),
                    (elevation, "M" + " ".join(vertices[30:])[1:])]
assert len(paths) == 33 and len(master) == len(STROKES)
rows = []
for index, (elevation, line) in enumerate(paths):
    row = f'  <path data-elevation-m="{elevation}" d="{line}"'
    if index in STROKES:
        stroke = master[STROKES[index]]
        assert stroke.get("data-elevation-m") == elevation
        paired = register(points(line), points(stroke.get("d")))
        row += ' data-tin="' + " ".join(f"{x:.3f},{y:.3f}" for x, y in paired) + '"'
    rows.append(row + "/>")
target.write_text(source[:source.index("  <path")] + "\n".join(rows) + "\n</svg>\n")
