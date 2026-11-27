"""Build reports/logo-compare.html: the two logo versions (and the current one) on dark, bright, lapis and the painted cover, at large and badge size.

    python scripts/art/tof/logo-compare.py
Self-contained (images inlined as base64); needs art/assets/promotion/logo/ from logo-cut.py and the covers in src/assets/promotion/.
"""
import base64
import io
from PIL import Image

L = 'art/assets/promotion/logo/'


def b64(path, w=None, fmt='WEBP', q=88):
    im = Image.open(path)
    if w and im.width > w:
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, fmt, quality=q, method=6) if fmt == 'WEBP' else im.save(buf, fmt, quality=q)
    return f'data:image/{fmt.lower()};base64,' + base64.b64encode(buf.getvalue()).decode()


logos = {'a': b64(L + 'logo-a.png', 900), 'b': b64(L + 'logo-b.png', 900), 'old': b64(L + 'previous/tof-logo-old.png', 900)}
badge = {k: b64(L + f'logo-{k}_120.png', None, 'PNG') for k in 'ab'}
badge['old'] = b64(L + 'previous/tof-logo-old.png', 120, 'PNG')
flat = {k: b64(L + f'logo-{k}-flat.png', 600) for k in 'ab'}
lapis = b64('public/images/brand/lapis-tile.webp')
cover = b64('src/assets/promotion/cover_1920x1080.jpg', 1100, 'JPEG', 82)
tall = b64('src/assets/promotion/cover_1080x1920.jpg', 520, 'JPEG', 82)

NAMES = {'a': 'A · Stacked stone-and-gold lockup', 'b': 'B · Die-emblem papyrus banner', 'old': 'Current logo (for reference)'}


def cell(cls, key, label, extra=''):
    return f'<figure class="cell {cls}" {extra}><div class="stage"><div class="lg lg-{key}" role="img" aria-label="{NAMES[key]} on {label}"></div></div><figcaption>{label}</figcaption></figure>'


def flatcell(key):
    if key not in flat:
        return ''
    return f'<figure class="cell flat"><div class="stage"><div class="lg lg-f{key}" role="img" aria-label="one-colour fallback" style="width:min(100%,300px)"></div></div><figcaption>one-colour fallback</figcaption></figure>'


def row(key):
    return f'''<section><h2>{NAMES[key]}</h2><div class="grid">
{cell('dark', key, 'dark')}{cell('bright', key, 'bright')}{cell('lapis', key, 'lapis tile')}
<figure class="cell cover"><div class="stage"><div class="lg corner lg-{key}" role="img" aria-label="{NAMES[key]} on the painted cover"></div></div><figcaption>painted cover, bottom-right as on the 16:9 covers</figcaption></figure>
<figure class="cell tall"><div class="stage"><div class="lg corner lg-{key}" role="img" aria-label="{NAMES[key]} on the tall cover"></div></div><figcaption>painted 9:16 cover</figcaption></figure>
{flatcell(key)}
</div></section>'''


html = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Volt Flicker logo options</title>
<style>
:root{{--l-a:url({logos['a']});--l-b:url({logos['b']});--l-old:url({logos['old']});--f-a:url({flat['a']});--f-b:url({flat['b']});--cover:url({cover});--tall:url({tall});--lapis:url({lapis});--bg:#0b1522;--panel:#13233a;--ink:#f3ecd8;--mute:#b8c4d6;--gold:#f5c542}}
@media (prefers-color-scheme:light){{:root{{--bg:#f1ede2;--panel:#fffdf6;--ink:#1d2a3c;--mute:#51607a}}}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif;padding:20px 16px 60px}}
main{{max-width:1180px;margin:0 auto}}h1{{font-size:1.7rem;margin:.2em 0}}h2{{font-size:1.2rem;margin:1.6em 0 .6em;color:var(--gold)}}
p,li{{color:var(--mute)}}p.lead{{font-size:1.05rem;color:var(--ink)}}
.grid{{align-items:start;display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}}
.cell{{margin:0;background:var(--panel);border-radius:14px;overflow:hidden;box-shadow:0 2px 0 rgba(0,0,0,.25)}}
.stage{{display:grid;place-items:center;min-height:220px;padding:18px;background-size:cover;background-position:center}}
.lg{{background:center/contain no-repeat;width:min(100%,520px)}}.lg-a{{background-image:var(--l-a);aspect-ratio:1024/575}}.lg-b{{background-image:var(--l-b);aspect-ratio:2/1}}.lg-old{{background-image:var(--l-old);aspect-ratio:1024/740;width:min(100%,380px)}}.lg-fa{{background-image:var(--f-a);aspect-ratio:1024/575}}.lg-fb{{background-image:var(--f-b);aspect-ratio:2/1}}figcaption{{padding:8px 12px;font-size:.82rem;color:var(--mute)}}
.dark .stage{{background:#0a1d33}}.bright .stage{{background:#f5f0e1}}.lapis .stage{{background:#0a1d33 var(--lapis) center/256px 256px}}
.cover .stage{{background-image:var(--cover);position:relative;aspect-ratio:16/9;min-height:0;padding:0}}
.tall .stage{{background-image:var(--tall);position:relative;aspect-ratio:9/16;min-height:0;padding:0;max-height:420px}}
.cover .corner{{position:absolute;right:3%;bottom:5%;width:19%}}.tall .corner{{position:absolute;right:5%;bottom:3%;width:44%}}.badges img{{display:block}}
.flat .stage{{background:#274066}}
.sizes{{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;margin-top:10px}}
.sz{{background:var(--panel);border-radius:14px;padding:14px}}.sz b{{display:block;margin-bottom:8px;color:var(--ink)}}
.badges{{display:flex;gap:10px;flex-wrap:wrap;align-items:center}}.badges div{{padding:8px;border-radius:10px;display:grid;place-items:center}}
.tile{{width:300px;max-width:100%;aspect-ratio:16/9;background:var(--cover) center/cover;position:relative;border-radius:8px;margin-top:10px}}
.tile .lg{{position:absolute;right:4%;bottom:6%;width:34%}}
code{{background:rgba(127,127,127,.2);padding:1px 6px;border-radius:6px}}
.reco{{background:var(--panel);border-left:5px solid var(--gold);padding:12px 18px;border-radius:10px}}
</style></head><body><main>
<h1>Volt Flicker: logo options (#Logo-1)</h1>
<p class="lead">Two painted redesigns, cut out and ready. Nothing is shipped yet: the game still uses the current logo. Both spell VOLT FLICKER exactly and use the game's own palette (gold, lapis, turquoise, ivory) with carved-capital lettering instead of the old chipped cartoon letters.</p>
<div class="reco"><b>Recommendation: A.</b>
<ul><li>At the 120 px badge A's two big words are about 21 px tall (measured on the paintings); B's FAITH is about 16 px and its TRIALS OF line only about 8 px, because B spends half its width on the emblem. On a portal thumbnail the title has to be readable at a glance.</li>
<li>A carries its own lapis cartouche, so it holds on dark, bright and busy painted covers without a glow. B relies on a cream banner that fights bright covers.</li>
<li>A's winged sun disc and rope border read as Egypt immediately; B's die-with-game-icons says <i>dice game</i> best, so keep that die emblem for the app icon / favicon and the store page header.</li></ul></div>
{row('a')}{row('b')}{row('old')}
<section><h2>Small sizes</h2><p>Judge these at 1:1. The 400×225 tiles are mock-ups of the portal tile with the logo bottom-right at the width the cover compositor uses (88 px minimum).</p>
<div class="sizes">
{''.join(f'<div class="sz"><b>{NAMES[k]}</b><div class="badges"><div style="background:#0a1d33"><img src="{badge[k]}" alt="120 px on dark"></div><div style="background:#f5f0e1"><img src="{badge[k]}" alt="120 px on bright"></div></div><div class="tile"><div class="lg lg-{k}" role="img" aria-label="{NAMES[k]} on a 16:9 tile"></div></div></div>' for k in ('a','b','old'))}
</div></section>
<section><h2>Switching (one line)</h2>
<p>The loading screen, <code>index.html</code>'s preload and the cover compositor all read <code>public/images/brand/tof-logo.png</code>, <code>tof-logo.webp</code> and <code>tof-logo_384.webp</code>.</p>
<p><code>python scripts/art/tof/logo-ship.py a</code> (or <code>b</code>; <code>old</code> restores the current one), then <code>python scripts/art/tof/cover-cut.py</code> to put it on the covers. The app icons (icon-192/512) are separate and untouched.</p></section>
</main></body></html>'''
open('reports/logo-compare.html', 'w', encoding='utf-8').write(html)
print('reports/logo-compare.html', round(len(html) / 1e6, 2), 'MB')
