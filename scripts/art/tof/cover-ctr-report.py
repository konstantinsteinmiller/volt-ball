"""Cover CTR comparison for Volt Flicker: old non-painted plates vs the four Gemini-painted scenarios.

    python scripts/art/tof/cover-ctr-report.py            # -> reports/cover-ctr-tof.html + reports/cover-ctr-tof.json

No portal data went into this. It ranks the covers against each other: the pixel metrics are MEASURED at the size a
portal grid shows (250 px wide), the rubric points are an art-direction judgement made from the thumbnails, and the rubric
weights come from what the web evidence agrees on (one enormous focal subject, a face, high contrast, legible at tiny size,
no clutter, calm edges). The "index" is relative to the old plate of the SAME scenario (= 100); it is not a click rate.

Evidence the rubric is built from (practitioner guidance and vendor A/B write-ups; no controlled public study exists):
  - Poki for Developers, thumbnail guide + A/B thumbnail tests: the image must show what the game is; judged on total playtime
    (conversion x playtime), not clicks alone -> "premise" is a rubric line, not just "pop".
  - GDevelop thumbnail guide: faces, strong silhouettes, distinct colours; the click is decided in 2-3 seconds.
  - Steam capsule guides (games.gg, presskit.gg, bugnet, steampageanalyzer): one focal subject, high contrast, readable at
    120-184 px, minimal text/clutter; a wide shot with six characters becomes noise at thumbnail size.
  - SplitMetrics (MyTona) icon tests: expressive "action mouth" characters beat a calm face; Supercent/Supersonic: bright
    saturated background vs subject contrast lifted conversion 36-48 %; Asodesk (Towerlands): which character matters.
"""
import base64
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / 'art-sheets/promotion/tof'
OUT = ROOT / 'reports'
THUMB = (250, 141)

NAMES = {'s1': 'The throw', 's2': 'The duel', 's3': 'The smash', 's4': 'The weighing'}

# Rubric 0-10, from the 250 px thumbnails (see contact sheet in the report). Weights sum to 1.
WEIGHTS = {'focal': 0.25, 'face': 0.20, 'premise': 0.20, 'pop': 0.15, 'tension': 0.10, 'small': 0.10}
RUBRIC = {
    # one enormous subject / a face with attitude / says "dice duel with Egyptian gods" at a glance / colour+contrast /
    # the moment before / still reads at 250 px with the corners calm
    's1': dict(painted=dict(focal=8, face=7, premise=9, pop=9, tension=7, small=8),
               plate=dict(focal=6, face=4, premise=7, pop=5, tension=3, small=5),
               note='One enormous axe die in an arc of four more dice, Anubis smirking behind in a gold burst. Dice ARE the genre, so a stranger gets the game at once, and the corners are the quietest of the four (clean top-left for the CrazyGames badge). Anubis is smaller than in the first roll and the arc is busier.'),
    's2': dict(painted=dict(focal=7, face=10, premise=7, pop=9, tension=9, small=6),
               plate=dict(focal=5, face=6, premise=6, pop=5, tension=4, small=5),
               note='Two huge faces, a smirk against a snarl, with a gold crackle between two tiny dice. Best face hook and tension; the dice that sell the game are small, Anubis\' ear sits in the CrazyGames top-left badge zone and Ammit\'s collar in the logo zone.'),
    's3': dict(painted=dict(focal=9, face=6, premise=7, pop=9, tension=9, small=7),
               plate=dict(focal=7, face=3, premise=5, pop=5, tension=3, small=4),
               note='Axe cracking a helm in a white-gold flash, Set glaring behind, two dice flying. Best action and colour; Set is a weaker, less known face than Anubis or the lion, and the axe handle crosses the CrazyGames top-left badge zone.'),
    's4': dict(painted=dict(focal=7, face=7, premise=7, pop=7, tension=8, small=7),
               plate=dict(focal=4, face=4, premise=5, pop=4, tension=4, small=4),
               note='Golden scales with a die against a faith coin, and a roaring Ammit in a violet temple hall. Strong story, but two competing focal points (scales and lion), a dark left pillar, and the softest edges of the four.'),
}


def thumb(path):
    im = Image.open(path).convert('RGB')
    return im.resize(THUMB, Image.LANCZOS)


def lum(a):
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


def saliency(a):
    """Spectral-residual saliency (Hou & Zhang 2007), summed over Lab-ish channels, normalised to sum 1."""
    sal = np.zeros(a.shape[:2])
    for ch in range(3):
        f = np.fft.fft2(a[..., ch])
        logamp = np.log(np.abs(f) + 1e-8)
        phase = np.angle(f)
        resid = logamp - ndi.uniform_filter(logamp, 3)
        sal += np.abs(np.fft.ifft2(np.exp(resid + 1j * phase))) ** 2
    sal = ndi.gaussian_filter(sal, 2.5)
    return sal / sal.sum()


def metrics(path):
    im = thumb(path)
    a = np.asarray(im, dtype=float)
    H, W = a.shape[:2]
    s = saliency(a)
    # focus concentration: the share of all saliency inside the best window of 28 % of the frame's area
    wh, ww = int(H * 0.53), int(W * 0.53)
    ii = s.cumsum(0).cumsum(1)
    ii = np.pad(ii, ((1, 0), (1, 0)))
    best = 0
    for y in range(0, H - wh, 3):
        for x in range(0, W - ww, 3):
            v = ii[y + wh, x + ww] - ii[y, x + ww] - ii[y + wh, x] + ii[y, x]
            best = max(best, v)
    L = lum(a)
    top = s >= np.quantile(s, 0.9)
    contrast = float(abs(L[top].mean() - L[~top].mean()))
    # colourfulness (Hasler & Susstrunk 2003)
    rg = a[..., 0] - a[..., 1]
    yb = 0.5 * (a[..., 0] + a[..., 1]) - a[..., 2]
    colourful = float(np.hypot(rg.std(), yb.std()) + 0.3 * np.hypot(rg.mean(), yb.mean()))
    # clutter: edge density at thumbnail size
    g = ndi.gaussian_gradient_magnitude(L, 1.0)
    edges = g > 12
    ul = edges[: H // 3, : W // 4].mean()
    lr = edges[int(H * .75):, int(W * .67):].mean()
    return dict(focus=round(float(best), 3), contrast=round(contrast, 1), colour=round(colourful, 1),
                clutter=round(float(edges.mean()), 3), ul_busy=round(float(ul), 3), lr_busy=round(float(lr), 3),
                mean_lum=round(float(L.mean()), 1))


def score(r):
    return round(10 * sum(WEIGHTS[k] * r[k] for k in WEIGHTS) / 10 * 10, 1)  # 0-100


def b64(path, w=480):
    im = Image.open(path).convert('RGB')
    im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=82)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()


def main():
    OUT.mkdir(exist_ok=True)
    rows = []
    for sid in NAMES:
        plate = WORK / f'plates/{sid}-16x9.png'
        # a painting that failed the dice rule sits in rejected/ (kept, never shipped); it is still scored so the ranking is not
        # decided by which scenario happened to roll a die with an ankh face
        master = next((WORK / f'{d}/{sid}-16x9.{e}' for d in ('painted', 'rejected') for e in ('jpg', 'png', 'webp') if (WORK / f'{d}/{sid}-16x9.{e}').exists()), None)
        dice_ok = 'painted' in master.parts[-2]
        rb = RUBRIC[sid]
        po, pa = score(rb['plate']), score(rb['painted'])
        rows.append(dict(id=sid, name=NAMES[sid], note=rb['note'], dice_rule='pass' if dice_ok else 'REJECTED (ankh used as a die face) - re-roll pending', plate=dict(score=po, **metrics(plate), img=b64(plate)),
                         painted=dict(score=pa, **metrics(master), img=b64(master)), rubric=rb, uplift=round(pa / po * 100)))
    rows.sort(key=lambda r: -r['painted']['score'])
    # tie-break: when the top two are within 2 points, the covers' MEASURED corner calm decides (portals badge the top-left, the logo
    # layer sits bottom-right): lower upper-left + lower-right edge density wins
    if len(rows) > 1 and rows[0]['painted']['score'] - rows[1]['painted']['score'] <= 2.0:
        calm = lambda r: r['painted']['ul_busy'] + r['painted']['lr_busy']
        if calm(rows[1]) < calm(rows[0]):
            rows[0], rows[1] = rows[1], rows[0]
    (OUT / 'cover-ctr-tof.json').write_text(json.dumps([{k: ({kk: vv for kk, vv in v.items() if kk != 'img'} if isinstance(v, dict) and 'img' in v else v)
                                                         for k, v in r.items()} for r in rows], indent=2), encoding='utf-8')
    html = ['<!doctype html><meta charset=utf-8><title>Volt Flicker cover CTR comparison</title>',
            '<style>body{font:15px system-ui;background:#0b1230;color:#f3e9c8;margin:24px}h1{color:#ffd45a}table{border-collapse:collapse;margin:12px 0}'
            'td,th{border:1px solid #2b3a78;padding:4px 8px;text-align:right}th{background:#16224f}.w{color:#ffd45a;font-weight:700}'
            '.g{display:grid;grid-template-columns:1fr 1fr;gap:12px;max-width:1000px}img{width:100%;border-radius:6px}.t{width:250px}</style>',
            '<h1>Volt Flicker — cover CTR comparison (old plates vs Gemini-painted)</h1>',
            '<p>Weights: ' + ', '.join(f'{k} {int(v * 100)}%' for k, v in WEIGHTS.items()) + '. Score 0-100; uplift = painted score as % of the same scenario\'s old plate. '
            'This ranks covers against each other; it is not a click rate. Pixel metrics measured at 250 px wide. Tie-break (top two within 2 points): measured corner calm. Dice rule: every visible die face a DIFFERENT game icon, no pips, no ankh.</p>']
    for i, r in enumerate(rows):
        html.append(f'<h2>{i + 1}. {r["name"]} {"<span class=w>(winner)</span>" if i == 0 else ""} — dice rule: {r["dice_rule"]} — painted {r["painted"]["score"]}, old plate {r["plate"]["score"]}, uplift {r["uplift"]}%</h2><p>{r["note"]}</p>')
        html.append(f'<div class=g><div><b>old plate</b><img src="{r["plate"]["img"]}"></div><div><b>painted</b><img src="{r["painted"]["img"]}"></div></div>')
        html.append('<table><tr><th></th>' + ''.join(f'<th>{k}</th>' for k in ('focus', 'contrast', 'colour', 'clutter', 'ul_busy', 'lr_busy')) + '</tr>')
        for lab in ('plate', 'painted'):
            html.append(f'<tr><th>{lab}</th>' + ''.join(f'<td>{r[lab][k]}</td>' for k in ('focus', 'contrast', 'colour', 'clutter', 'ul_busy', 'lr_busy')) + '</tr>')
        html.append('</table><table><tr><th>rubric</th>' + ''.join(f'<th>{k}</th>' for k in WEIGHTS) + '</tr>')
        for lab in ('plate', 'painted'):
            html.append(f'<tr><th>{lab}</th>' + ''.join(f'<td>{r["rubric"][lab][k]}</td>' for k in WEIGHTS) + '</tr>')
        html.append('</table>')
    (OUT / 'cover-ctr-tof.html').write_text('\n'.join(html), encoding='utf-8')
    for r in rows:
        p, q = r['plate'], r['painted']
        print(f'{r["name"]:14} painted {q["score"]:5} (plate {p["score"]:5}, x{r["uplift"]}%) | focus {p["focus"]}->{q["focus"]} contrast {p["contrast"]}->{q["contrast"]} '
              f'colour {p["colour"]}->{q["colour"]} clutter {p["clutter"]}->{q["clutter"]} ul {q["ul_busy"]} lr {q["lr_busy"]}')


if __name__ == '__main__':
    main()
