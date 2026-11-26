"""Geometry helpers the Argentina sources share: simplification and the map window.

The hex grid is 25 km, so a ring only needs to be accurate to about a kilometre.
Douglas–Peucker in degrees keeps the official IGN polygons usable without holding
every vertex of a 1:250 000 coastline.
"""

from __future__ import annotations

import math


def _dist(p, a, b) -> float:
    """Perpendicular distance from p to the segment a–b, in the same units as the coordinates."""
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return math.hypot(x - x1, y - y1)
    t = max(0.0, min(1.0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - (x1 + t * dx), y - (y1 + t * dy))


def simplify(ring: list[tuple[float, float]], epsilon: float) -> list[tuple[float, float]]:
    """Ramer–Douglas–Peucker. `epsilon` is in the same units as the coordinates (degrees here)."""
    if len(ring) < 3:
        return list(ring)
    keep = [False] * len(ring)
    keep[0] = keep[-1] = True
    stack = [(0, len(ring) - 1)]
    while stack:
        i, j = stack.pop()
        a, b = ring[i], ring[j]
        kmax, dmax = None, 0.0
        for k in range(i + 1, j):
            d = _dist(ring[k], a, b)
            if d > dmax:
                kmax, dmax = k, d
        if kmax is not None and dmax > epsilon:
            keep[kmax] = True
            stack.append((i, kmax))
            stack.append((kmax, j))
    return [p for p, k in zip(ring, keep) if k]


def ring_bounds(ring: list[tuple[float, float]]) -> tuple[float, float, float, float]:
    xs = [p[0] for p in ring]
    ys = [p[1] for p in ring]
    return min(xs), min(ys), max(xs), max(ys)


def on_playable_map(ring: list[tuple[float, float]]) -> bool:
    """True for mainland Argentina, Tierra del Fuego island and the Malvinas.

    The official IGN polygon of Tierra del Fuego province also contains the
    Antarctic sector (south of 60°S) and the South Atlantic islands east of
    about 50°W (Georgias del Sur, Sándwich del Sur). Those parts stay in the
    source files, but drawing them would shrink the rest of the country the
    way Alaska would on the original US map. A ring is kept when it reaches
    north of 59°S and west of 51°W.
    """
    if len(ring) < 3:
        return False
    _, min_lat, _, max_lat = ring_bounds(ring)
    min_lon = min(p[0] for p in ring)
    if max_lat < -59.0:
        return False
    if min_lon > -51.0:
        return False
    return True


def clean_rings(rings: list[list[tuple[float, float]]], epsilon: float) -> list[list[tuple[float, float]]]:
    out = []
    for ring in rings:
        if not on_playable_map(ring):
            continue
        s = simplify(ring, epsilon)
        if len(s) >= 3 and on_playable_map(s):
            out.append([(round(x, 5), round(y, 5)) for x, y in s])
    return out
