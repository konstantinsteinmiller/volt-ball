"""Cover CTR estimate report: reports/cover-ctr-report.html (self-contained besides its small thumbnails).

    python scripts/art/cover-ctr-report.py

Scores every cover (4 scenarios x 3 formats x with / without the logo) with a stated rubric and turns the score into an
estimated Crazy Games click-through rate against the Merge Idle War baseline (0.40 % in the Clicker category). The rubric
points are an art-direction judgement; the pixel metrics beside them are measured from the images. No portal data went into
this: it ranks covers against each other, it does not predict a portal's exact number.
"""
import json, math, os
from PIL import Image, ImageFilter, ImageStat

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
P = 'src/assets/merge-golf-army/assets/promotion/'
OUT = 'reports'
os.makedirs(OUT + '/thumbs', exist_ok=True)

BASE_CTR = 0.40      # Merge Idle War, Clicker category on CrazyGames (%)
TARGET_CTR = 0.80    # design-report target for Volt Ball
SUCCESS_CTR = 0.60   # go / no-go threshold from the GDD

# rubric (0-10): focal point at thumbnail size, colour pop against a bright portal grid, how clearly it says merge+golf+army,
# character appeal for 10-15 year olds
SCEN = {
    1: dict(name='The long shot', note='Black mystery unit at the gold hole, dotted aim line, tiny fire unit. Reads as golf at once, but the hero is a silhouette and the army is missing.',
            focal=7, colour=6, promise=8, character=4),
    2: dict(name='The burst', note='One huge angry storm-cloud unit inside golden shock rings with flying coins. Biggest face, strongest colour, but no hole or golf cue.',
            focal=9, colour=9, promise=5, character=9),
    3: dict(name='The boss lair', note='Army of units lined up against the green orc boss in front of lava. Best story (army vs boss) and the strongest hot / cool contrast; busier at small sizes.',
            focal=7, colour=8, promise=9, character=8),
    4: dict(name='The gate bursts', note='Glowing gold hole in front of a dungeon gate bursting open with light. Clear goal and a warm focal glow; the hero is again a black silhouette.',
            focal=8, colour=7, promise=7, character=4),
}
W = dict(focal=.3, colour=.2, promise=.2, character=.3)
# crop quality per format (score points): how well the 16:9 master survives the crop
FMT = {
    '1920x1080': {1: 0.0, 2: 0.0, 3: 0.2, 4: 0.0},
    '800x800':   {1: -0.2, 2: 0.3, 3: 0.1, 4: -0.1},
    '800x1200':  {1: -0.2, 2: 0.4, 3: -0.1, 4: -0.1},
}
# the title logo sits bottom-right: it helps an unknown game (name + genre word) when it covers empty floor and costs when it covers the hero
LOGO = {
    '1920x1080': {1: 0.5, 2: 0.2, 3: 0.3, 4: 0.4},
    '800x800':   {1: 0.4, 2: -0.2, 3: 0.0, 4: 0.2},
    '800x1200':  {1: 0.3, 2: -0.3, 3: -0.2, 4: 0.1},
}
FILES = {'1920x1080': ('cover_1920x1080.jpg', 'cover-logo_1920x1080.jpg'),
         '800x800': ('cover_800x800.jpg', 'cover-logo_800x800.jpg'),
         '800x1200': ('cover_800x1200.webp', 'cover-logo_800x1200.webp')}


def metrics(path):
    im = Image.open(path).convert('RGB')
    small = im.resize((200, round(200 * im.height / im.width)))
    hsv = small.convert('HSV')
    sat = ImageStat.Stat(hsv).mean[1] / 255 * 100
    lum = small.convert('L')
    contrast = ImageStat.Stat(lum).stddev[0] / 255 * 100
    edges = lum.filter(ImageFilter.FIND_EDGES)
    w, h = edges.size
    cx0, cx1, cy0, cy1 = w // 4, w * 3 // 4, h // 4, h * 3 // 4
    centre = ImageStat.Stat(edges.crop((cx0, cy0, cx1, cy1))).mean[0]
    whole = ImageStat.Stat(edges).mean[0] or 1
    return round(sat, 1), round(contrast, 1), round(centre / whole, 2)


def multiplier(score):
    return 2 ** ((score - 5.5) / 2.8)   # score 5.5 = a Merge Idle War level cover (1.0x); +2.8 points doubles the CTR


rows = []
for fmt, (plain, logo) in FILES.items():
    for n, sc in SCEN.items():
        base = sum(sc[k] * W[k] for k in W)
        for has_logo, f in ((False, plain), (True, logo)):
            score = base + FMT[fmt][n] + (LOGO[fmt][n] if has_logo else 0)
            score = max(0, min(10, score))
            ctr = BASE_CTR * multiplier(score)
            lo, hi = ctr * 0.7, ctr * 1.35
            p_success = 1 / (1 + math.exp(-(ctr - SUCCESS_CTR) / 0.2))
            src = P + f's{n}/' + f
            sat, con, cen = metrics(src)
            thumb = f'thumbs/s{n}-{fmt}-{"logo" if has_logo else "plain"}.jpg'
            im = Image.open(src).convert('RGB')
            im.thumbnail((520, 520))
            im.save(OUT + '/' + thumb, quality=82)
            rows.append(dict(scenario=n, name=sc['name'], fmt=fmt, logo=has_logo, score=round(score, 2), ctr=round(ctr, 2), lo=round(lo, 2), hi=round(hi, 2),
                             p=round(p_success * 100), sat=sat, contrast=con, centre=cen, thumb=thumb, file=src.replace('src/assets/merge-golf-army/assets/promotion/', '')))

rows.sort(key=lambda r: -r['ctr'])
best = rows[0]


def bar(r, mx):
    return f'<div class="bar"><i style="width:{r["ctr"] / mx * 100:.1f}%"></i><b>{r["ctr"]:.2f}%</b></div>'


mx = max(r['ctr'] for r in rows) * 1.05
rank_rows = ''.join(
    f'<tr><td>{i + 1}</td><td><img src="{r["thumb"]}" alt="" loading="lazy"></td><td>S{r["scenario"]} {r["name"]}</td><td>{r["fmt"]}</td>'
    f'<td>{"with logo" if r["logo"] else "no logo"}</td><td>{r["score"]:.1f}</td><td>{bar(r, mx)}</td><td class="mut">{r["lo"]:.2f} - {r["hi"]:.2f}%</td><td>{r["p"]}%</td></tr>'
    for i, r in enumerate(rows))

sections = ''
for fmt in FILES:
    cards = ''
    for n, sc in SCEN.items():
        pair = [r for r in rows if r['scenario'] == n and r['fmt'] == fmt]
        pair.sort(key=lambda r: r['logo'])
        imgs = ''.join(
            f'<figure><img src="{r["thumb"]}" alt="Scenario {n} {fmt} {"with" if r["logo"] else "without"} logo">'
            f'<figcaption><span class="tag">{"with logo" if r["logo"] else "no logo"}</span><b>{r["ctr"]:.2f}%</b> est. CTR'
            f'<small>score {r["score"]:.1f}/10 · {r["p"]}% to reach {SUCCESS_CTR:.1f}% · range {r["lo"]:.2f}-{r["hi"]:.2f}%</small>'
            f'<small>sat {r["sat"]}% · contrast {r["contrast"]}% · centre focus {r["centre"]}x</small></figcaption></figure>' for r in pair)
        cards += f'<div class="card"><h3>S{n} {sc["name"]}</h3><p class="mut">{sc["note"]}</p><div class="pair">{imgs}</div></div>'
    sections += f'<h2>{fmt}</h2><div class="grid">{cards}</div>'

# per scenario summary
summ = ''
for n, sc in SCEN.items():
    rs = [r for r in rows if r['scenario'] == n]
    avg = sum(r['ctr'] for r in rs) / len(rs)
    base = sum(sc[k] * W[k] for k in W)
    summ += (f'<tr><td>S{n} {sc["name"]}</td><td>{sc["focal"]}</td><td>{sc["colour"]}</td><td>{sc["promise"]}</td><td>{sc["character"]}</td>'
             f'<td>{base:.1f}</td><td>{avg:.2f}%</td></tr>')

html = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Volt Ball cover CTR estimates</title>
<style>
:root{{--bg:#f6f4ef;--card:#fff;--ink:#1d1b16;--mut:#6b675c;--line:#d9d4c6;--acc:#2f6fed;--ok:#1b8a4b;--gold:#d99a00}}
@media (prefers-color-scheme:dark){{:root{{--bg:#14161b;--card:#1d2027;--ink:#ecebe6;--mut:#9a9a92;--line:#33363f;--acc:#7aa2ff;--ok:#4cc380;--gold:#f0b429}}}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,Segoe UI,sans-serif;padding:16px}}
main{{max-width:1240px;margin:0 auto}}h1{{font-size:26px;margin:8px 0}}h2{{font-size:20px;margin:30px 0 10px}}h3{{margin:0 0 4px;font-size:16px}}
.mut{{color:var(--mut)}}.kpis{{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}}.kpi{{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}}
.kpi b{{font-size:28px;display:block}}.grid{{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(520px,1fr))}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}}.card p{{margin:0 0 10px;font-size:13px}}
.pair{{display:grid;grid-template-columns:1fr 1fr;gap:10px}}figure{{margin:0}}figure img{{width:100%;height:auto;border-radius:8px;border:1px solid var(--line);display:block}}
figcaption{{font-size:13px;margin-top:6px}}figcaption b{{font-size:20px;color:var(--gold);margin-right:6px}}figcaption small{{display:block;color:var(--mut)}}
.tag{{display:inline-block;font-size:11px;padding:1px 8px;border-radius:99px;border:1px solid var(--line);margin-right:8px}}
table{{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;font-size:13px}}th,td{{padding:6px 9px;border-bottom:1px solid var(--line);text-align:left;vertical-align:middle}}
th{{background:color-mix(in srgb,var(--line) 40%,var(--card))}}td img{{width:84px;border-radius:6px;display:block}}
.bar{{position:relative;height:22px;min-width:150px;background:color-mix(in srgb,var(--line) 50%,var(--card));border-radius:6px;overflow:hidden}}.bar i{{position:absolute;inset:0 auto 0 0;background:var(--acc)}}.bar b{{position:relative;padding-left:8px;line-height:22px;font-size:12px;color:#fff;text-shadow:0 1px 1px #000}}
.scroll{{overflow-x:auto}}ul{{margin:6px 0 0;padding-left:20px}}li{{margin:4px 0}}
@media (max-width:640px){{.grid{{grid-template-columns:1fr}}.pair{{grid-template-columns:1fr}}}}
</style></head><body><main>
<h1>Volt Ball: cover image CTR estimates</h1>
<p class="mut">24 covers: 4 scenarios x 3 formats (1920x1080, 800x800, 800x1200) x with / without the painted title logo. Estimated click-through rate in the CrazyGames style grid, scored against Merge Idle War's 0.40 % (Clicker). The design-report target is 0.80 %, the go / no-go line 0.60 %.</p>
<div class="kpis">
<div class="kpi"><b>{best["ctr"]:.2f}%</b>best estimate: S{best["scenario"]} {best["name"]}, {best["fmt"]}, {"with logo" if best["logo"] else "no logo"}</div>
<div class="kpi"><b>{sum(1 for r in rows if r["ctr"] >= TARGET_CTR)} / 24</b>reach the 0.80 % target</div>
<div class="kpi"><b>{sum(1 for r in rows if r["ctr"] >= SUCCESS_CTR)} / 24</b>reach the 0.60 % go / no-go line</div>
<div class="kpi"><b>{min(r["ctr"] for r in rows):.2f}%</b>weakest: S{rows[-1]["scenario"]} {rows[-1]["name"]}, {rows[-1]["fmt"]}</div>
</div>

<h2>Recommendation</h2>
<div class="card"><ul>
<li><b>Lead with S2 "The burst" and S3 "The boss lair"</b> on every portal: S2 has the loudest focal face and colour, S3 sells the army-versus-boss promise best. Run them as the first A/B pair.</li>
<li><b>Keep the logo off S2 portrait and square if the portal already prints the title</b> (it covers the cloud's edge); use the logo twin on S1, S3 and S4 where it sits on empty floor.</li>
<li><b>S1 and S4 need a visible hero before they can compete</b>: the black mystery unit is a silhouette. Painting a revealed hero (or a bright flame unit) into the silhouette is the single biggest upgrade available to them.</li>
<li><b>No cover shows the hole and the army together</b>. A fifth scenario (army charging the boss while a unit drops into the gold hole) would combine S3's story with S1's golf cue.</li>
</ul></div>

<h2>How the numbers are built</h2>
<div class="card"><p>Each scenario is scored 0-10 on four art-direction points, weighted: <b>focal point at thumbnail size 30 %</b>, <b>colour pop against a bright portal grid 20 %</b>, <b>how clearly it says merge + golf + army 20 %</b>, <b>character appeal for 10-15 year olds 30 %</b>. A crop adjustment (+/-0.4) says how well the 16:9 master survives each format, and the logo adds or costs up to 0.5 depending on what it covers. The score becomes a multiplier on the 0.40 % baseline: <code>x = 2^((score - 5.5) / 2.8)</code> (5.5 = a Merge Idle War level cover; 2.8 points doubles the CTR). The range is -30 % / +35 %. "Chance to reach 0.60 %" is a logistic on the estimate. The saturation, contrast and centre-focus figures beside each image are measured from the pixels and are there to support the scores, not to set them.</p>
<div class="scroll"><table><tr><th>scenario</th><th>focal</th><th>colour</th><th>promise</th><th>character</th><th>weighted</th><th>avg est. CTR (all 8 files)</th></tr>{summ}</table></div></div>

<h2>Ranking of all 24 covers</h2>
<div class="scroll"><table><tr><th>#</th><th></th><th>scenario</th><th>format</th><th>version</th><th>score</th><th>est. CTR</th><th>range</th><th>chance to reach {SUCCESS_CTR:.1f}%</th></tr>{rank_rows}</table></div>

{sections}

<h2>Limits</h2>
<div class="card"><ul>
<li>This is a ranking of covers against each other from art direction and pixel measurements. No portal click data went into it; real CTR also depends on the category, the neighbouring tiles, the title text a portal prints and the day's traffic.</li>
<li>Formats differ by portal: a square tile and a portrait tile are not shown to the same audience, so compare a cover with its own format's siblings first.</li>
<li>Replace these estimates with measured CTR as soon as the first portal reports impressions; keep the winning scenario and retire the weakest.</li>
</ul></div>
</main></body></html>'''
open(OUT + '/cover-ctr-report.html', 'w', encoding='utf-8').write(html)
json.dump(rows, open(OUT + '/cover-ctr.json', 'w', encoding='utf-8'), indent=1)
print('rows', len(rows), 'best', best['name'], best['fmt'], best['logo'], best['ctr'])
for r in rows[:5] + rows[-3:]:
    print(r['name'], r['fmt'], r['logo'], r['score'], r['ctr'], r['p'])
