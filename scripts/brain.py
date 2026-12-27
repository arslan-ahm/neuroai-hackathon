"""Turns the fsaverage5 human cortex template into a small file for the site.

    uv run --no-project --with nilearn python scripts/brain.py

Each left-hemisphere vertex also gets a position on the network's 20 x 20 sheet,
so the sheet can be drawn as areas on the cortex.
"""
import numpy as np
from nilearn import datasets, surface

fs = datasets.fetch_surf_fsaverage("fsaverage5")
SIDE = 20
verts, faces, folds, sheet = [], [], [], []
for side in ("left", "right"):
    v, f = surface.load_surf_mesh(fs[f"pial_{side}"])
    v, f = np.asarray(v, float), np.asarray(f)
    s = np.asarray(surface.load_surf_data(fs[f"sulc_{side}"]), float)
    faces.append(f + sum(len(x) for x in verts))
    verts.append(v)
    folds.append(np.clip((s - np.percentile(s, 2)) / np.ptp(np.percentile(s, [2, 98])), 0, 1))
    uv = np.full((len(v), 2), -1.0)
    if side == "left":
        p = np.asarray(surface.load_surf_mesh(fs["sphere_left"])[0], float)
        p /= np.linalg.norm(p, axis=1, keepdims=True)
        # Look at the brain from its left and stretch the sheet over what is visible,
        # so no area of the network ends up hidden inside a fold.
        a, b = -v[:, 1], v[:, 2]
        a, b = a - (a.max() + a.min()) / 2, b - (b.max() + b.min()) / 2
        turn, reach = np.arctan2(b, a), np.hypot(a, b)
        lateral = p[:, 0] < 0.1
        bins = np.linspace(-np.pi, np.pi, 49)
        edge = np.array([reach[lateral & (abs(np.angle(np.exp(1j * (turn - t)))) < 0.12)].max() for t in bins])
        r = reach / (np.interp(turn, bins, edge) * 0.95)
        x, y = r * np.cos(turn), r * np.sin(turn)
        k = np.where(np.maximum(abs(x), abs(y)) > 0, r / np.maximum(np.maximum(abs(x), abs(y)), 1e-9), 1)
        inside = (r <= 1) & lateral
        uv[inside] = np.stack([(x * k + 1) / 2, (1 - y * k) / 2], 1)[inside] * (SIDE - 1)
    sheet.append(uv)
v, f, s, uv = np.concatenate(verts), np.concatenate(faces), np.concatenate(folds), np.concatenate(sheet)
v -= (v.max(0) + v.min(0)) / 2
v /= abs(v).max()
with open("public/model/brain.bin", "wb") as out:
    np.array([len(v), len(f)], "<u4").tofile(out)
    (v * 32767).round().astype("<i2").tofile(out)
    f.astype("<u2").tofile(out)
    np.where(uv < 0, 65535, uv * 3000).round().astype("<u2").tofile(out)
    (s * 255).round().astype("u1").tofile(out)
print(len(v), len(f), "on sheet", (uv[:, 0] >= 0).sum(), "extent", np.ptp(v, axis=0))
cells = np.round(uv[uv[:, 0] >= 0]).astype(int)
print("neurons with a vertex:", len({tuple(c) for c in cells}), "of 400")
