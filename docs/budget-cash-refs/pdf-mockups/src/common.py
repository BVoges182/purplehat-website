"""Shared CSS, helpers and SVG charts for the Purple Hat PDF mock-ups."""
import html, math

NAVY = "#15244A"
NAVY2 = "#2B3F73"
LIGHT = "#E4EEF9"
LIGHT2 = "#CFE1F4"
INK = "#1B2433"
MUTED = "#6B778C"
LINE = "#D5DDE8"
RED = "#C0392B"
GREEN = "#1E7B45"
AMBER = "#D98E04"
BEIGE_BG, BEIGE_FG = "#F4EAD3", "#8A6516"
BLUE_BG, BLUE_FG = "#DCEBFA", "#1F5A99"

CSS = f"""
@page portrait {{ size: 210mm 297mm; margin: 0; }}
@page landscape {{ size: 297mm 210mm; margin: 0; }}
* {{ box-sizing: border-box; }}
html, body {{ margin:0; padding:0; }}
body {{ font-family: 'Inter', 'Roboto', sans-serif; color:{INK}; font-size:9pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
.page {{ position:relative; overflow:hidden; page-break-after: always; break-after: page; padding: 11mm 12mm 0 12mm; background:#fff; }}
.page:last-child {{ page-break-after: auto; break-after: auto; }}
.portrait {{ page: portrait; width:210mm; height:296.6mm; }}
.landscape {{ page: landscape; width:297mm; height:209.6mm; }}
.cond {{ font-family:'Barlow Condensed','Oswald','Roboto Condensed',sans-serif; text-transform:uppercase; letter-spacing:.04em; }}
.hdr {{ display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1.6px solid {NAVY}; padding-bottom:2.2mm; margin-bottom:4mm; }}
.hdr .co {{ font-size:8pt; color:{MUTED}; font-weight:600; letter-spacing:.02em; }}
.hdr .rt {{ text-align:right; font-size:7.5pt; color:{MUTED}; }}
.hdr .rt b {{ color:{NAVY}; }}
h1 {{ margin:0; font-size:25pt; line-height:1; color:{NAVY}; font-weight:700; }}
h2 {{ margin:0 0 1.6mm 0; font-size:13pt; color:{NAVY}; font-weight:700; }}
.sub {{ color:{MUTED}; font-size:8pt; margin-top:1mm; }}
.badges {{ display:flex; gap:1.6mm; margin-top:1.6mm; }}
.badge {{ font-size:6.2pt; font-weight:700; letter-spacing:.07em; padding:.8mm 2.2mm; border-radius:9px; text-transform:uppercase; }}
.badge.real {{ background:{BLUE_BG}; color:{BLUE_FG}; }}
.badge.ill {{ background:{BEIGE_BG}; color:{BEIGE_FG}; }}
.kpis {{ display:grid; grid-template-columns: repeat(4, 1fr); gap:3mm; margin:0 0 4mm 0; }}
.kpi {{ border:1px solid {LINE}; border-radius:2.2mm; padding:2.4mm 3mm; background:#fff; }}
.kpi .l {{ font-size:7pt; color:{MUTED}; font-weight:600; letter-spacing:.07em; text-transform:uppercase; }}
.kpi .v {{ font-family:'Barlow Condensed','Oswald',sans-serif; font-size:21pt; font-weight:700; color:{NAVY}; line-height:1.1; }}
.kpi .s {{ font-size:7pt; color:{MUTED}; }}
.kpi .s .neg {{ color:{RED}; font-weight:600; }} .kpi .s .pos {{ color:{GREEN}; font-weight:600; }}
.card-title {{ font-family:'Barlow Condensed','Oswald',sans-serif; text-transform:uppercase; letter-spacing:.05em; font-weight:700; color:{NAVY}; font-size:11.5pt; margin:0 0 1.4mm 0; }}
.card-title small {{ font-family:'Inter',sans-serif; text-transform:none; letter-spacing:0; font-weight:500; color:{MUTED}; font-size:7.5pt; margin-left:2mm; }}
table.t {{ width:100%; border-collapse:collapse; font-variant-numeric: tabular-nums; }}
table.t th {{ background:{NAVY}; color:#fff; font-size:6.8pt; font-weight:600; letter-spacing:.05em; text-transform:uppercase; padding:1.5mm 2mm; text-align:right; white-space:nowrap; }}
table.t th:first-child {{ text-align:left; }}
table.t td {{ padding:0 2mm; height:5.5mm; text-align:right; border-bottom:1px solid #E9EEF5; white-space:nowrap; }}
table.t td:first-child {{ text-align:left; }}
table.t tr.sec td {{ background:#F3F6FA; color:{NAVY}; font-weight:700; font-size:7pt; letter-spacing:.06em; text-transform:uppercase; height:5mm; }}
table.t tr.sub td {{ background:{LIGHT}; font-weight:700; color:{NAVY}; border-bottom:1px solid {LIGHT2}; }}
table.t tr.net td {{ background:{LIGHT2}; font-weight:800; color:{NAVY}; border-top:1.4px solid {NAVY}; border-bottom:1.4px solid {NAVY}; }}
table.t tr.memo td {{ color:{MUTED}; font-style:italic; }}
table.t.c td {{ height:4.35mm; }} table.t.c tr.sec td {{ height:4mm; }} table.t.c th {{ padding:1mm 1.5mm; }}
table.t td.ind {{ padding-left:6mm; }}
.neg {{ color:{RED}; }} .pos {{ color:{GREEN}; }}
.dot {{ display:inline-block; width:2.6mm; height:2.6mm; border-radius:50%; vertical-align:middle; }}
.dot.red {{ background:{RED}; }} .dot.green {{ background:{GREEN}; }} .dot.amber {{ background:{AMBER}; }}
.legend {{ font-size:7pt; color:{MUTED}; margin-top:2mm; }}
.legend .dot {{ width:2.2mm; height:2.2mm; margin:0 1mm 0 3mm; }}
.foot {{ position:absolute; left:12mm; right:12mm; bottom:6mm; display:flex; justify-content:space-between; font-size:6.8pt; color:{MUTED}; border-top:1px solid {LINE}; padding-top:1.6mm; }}
.box {{ border:1px solid {LINE}; border-radius:2.2mm; padding:3mm 4mm; }}
.commentary p {{ margin:0 0 3mm 0; line-height:1.5; font-size:8.6pt; }}
.commentary h3 {{ margin:0 0 .8mm 0; font-size:7.5pt; letter-spacing:.07em; text-transform:uppercase; color:{NAVY}; font-weight:700; }}
.grid2 {{ display:grid; grid-template-columns:1fr 1fr; gap:5mm; }}
.note {{ font-size:7.2pt; color:{MUTED}; line-height:1.45; }}
.tl {{ border-left:2px solid {LIGHT2}; margin-left:2mm; padding-left:4mm; }}
.tl .it {{ position:relative; margin-bottom:3.2mm; }}
.tl .it:before {{ content:''; position:absolute; left:-5.4mm; top:1mm; width:2.4mm; height:2.4mm; border-radius:50%; background:{NAVY}; }}
.tl .it.pend:before {{ background:#fff; border:1.5px solid {AMBER}; }}
.tl .it .w {{ font-weight:700; color:{NAVY}; font-size:8.4pt; }} .tl .it .d {{ color:{MUTED}; font-size:7.4pt; }}
.pill {{ display:inline-block; font-size:6.2pt; font-weight:700; letter-spacing:.07em; text-transform:uppercase; padding:.6mm 2mm; border-radius:9px; }}
.pill.ok {{ background:#DDF1E4; color:{GREEN}; }} .pill.draft {{ background:#FBEBC8; color:#9A6700; }} .pill.bad {{ background:#FADBD8; color:{RED}; }}
"""

def esc(s): return html.escape(str(s))

def n0(v, dash=False):
    """#,##0 with negatives in parentheses."""
    if v is None: return ""
    v = round(v)
    if v == 0 and dash: return "–"
    return f"({abs(v):,})" if v < 0 else f"{v:,}"

def pct(v, d=1):
    return f"({abs(v)*100:.{d}f}%)" if v < 0 else f"{v*100:.{d}f}%"

def cls_signed(v):
    return "neg" if round(v) < 0 else ("pos" if round(v) > 0 else "")

def header(company, title, period, page, total, badges):
    b = "".join(f'<span class="badge {k}">{t}</span>' for k, t in badges)
    return f"""<div class="hdr"><div><div class="co">{esc(company)}</div><h1 class="cond">{esc(title)}</h1>
<div class="sub">{esc(period)}</div><div class="badges">{b}</div></div>
<div class="rt"><b>Page {page} of {total}</b><br>Generated 28 Nov 2026 · USD</div></div>"""

def footer(left):
    return f'<div class="foot"><span>{esc(left)}</span><span>Demo data · Unaudited · PurpleHat Demo, LLC</span></div>'

def page(kind, inner):
    return f'<section class="page {kind}">{inner}</section>'

def doc(pages):
    return f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{"".join(pages)}</body></html>'

# ----------------------------------------------------------------- charts
def _ticks(lo, hi, n=5):
    span = max(hi - lo, 1)
    raw = span / n
    mag = 10 ** math.floor(math.log10(raw))
    step = min((m * mag for m in (1, 2, 2.5, 5, 10) if m * mag >= raw))
    t0 = math.floor(lo / step) * step
    out = []
    v = t0
    while v <= hi + step * 0.01:
        out.append(v); v += step
    return out

def chart(labels, series, minimum=None, w=520, h=190, bars=None, bar_color=NAVY, value_labels=False,
          y_pad=0.08, label_every=1, title_y=None):
    """series: list of (name, color, values, dash). bars: optional list of values drawn as bars."""
    ml, mr, mt, mb = 46, 56, 10, 24
    allv = [v for s in series for v in s[2]] + (bars or []) + ([minimum] if minimum is not None else [])
    lo, hi = min(allv + [0]) if bars else min(allv), max(allv)
    pad = (hi - lo) * y_pad
    lo = lo - pad if not bars else min(lo, 0)
    hi = hi + pad
    ticks = _ticks(lo, hi)
    lo, hi = min(ticks[0], lo), max(ticks[-1], hi)
    iw, ih = w - ml - mr, h - mt - mb
    X = lambda i: ml + (i + 0.5) * iw / len(labels)
    Y = lambda v: mt + (hi - v) * ih / (hi - lo)
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="100%" style="font-family:Inter,sans-serif">']
    for t in ticks:
        o.append(f'<line x1="{ml}" x2="{w-mr}" y1="{Y(t):.1f}" y2="{Y(t):.1f}" stroke="#E3E9F1" stroke-width="0.7"/>')
        o.append(f'<text x="{ml-5}" y="{Y(t)+2.5:.1f}" font-size="6.6" fill="{MUTED}" text-anchor="end">{n0(t)}</text>')
    if bars:
        bw = iw / len(labels) * 0.58
        for i, v in enumerate(bars):
            col = RED if (minimum is not None and v < minimum) else bar_color
            y0, y1 = Y(max(v, 0)), Y(min(v, 0))
            o.append(f'<rect x="{X(i)-bw/2:.1f}" y="{y0:.1f}" width="{bw:.1f}" height="{max(y1-y0,0.5):.1f}" fill="{col}" rx="1"/>')
            if value_labels:
                o.append(f'<text x="{X(i):.1f}" y="{y0-2.5:.1f}" font-size="6.2" fill="{INK}" text-anchor="middle">{n0(v)}</text>')
    if minimum is not None:
        o.append(f'<line x1="{ml}" x2="{w-mr}" y1="{Y(minimum):.1f}" y2="{Y(minimum):.1f}" stroke="{RED}" stroke-width="1.1" stroke-dasharray="4 3"/>')
        o.append(f'<text x="{w-mr+4}" y="{Y(minimum)-1:.1f}" font-size="6.4" fill="{RED}" font-weight="600">Minimum cash</text><text x="{w-mr+4}" y="{Y(minimum)+7:.1f}" font-size="6.4" fill="{RED}" font-weight="600">{n0(minimum)}</text>')
    for name, col, vals, dash in series:
        pts = " ".join(f"{X(i):.1f},{Y(v):.1f}" for i, v in enumerate(vals))
        d = f' stroke-dasharray="{dash}"' if dash else ""
        o.append(f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="1.8"{d} stroke-linejoin="round"/>')
        for i, v in enumerate(vals):
            o.append(f'<circle cx="{X(i):.1f}" cy="{Y(v):.1f}" r="1.9" fill="{col}"/>')
    for i, lab in enumerate(labels):
        if i % label_every == 0:
            o.append(f'<text x="{X(i):.1f}" y="{h-9}" font-size="6.6" fill="{MUTED}" text-anchor="middle">{esc(lab)}</text>')
    o.append(f'<line x1="{ml}" x2="{w-mr}" y1="{Y(0):.1f}" y2="{Y(0):.1f}" stroke="#9AA7BA" stroke-width="0.8"/>' if lo < 0 else '')
    o.append('</svg>')
    return "".join(o)

def legend(items):
    return '<div class="legend" style="margin:0 0 1mm 0">' + "".join(
        f'<span style="display:inline-block;width:5mm;height:0;border-top:2px solid {c};vertical-align:middle;margin-right:1.2mm;{"border-top-style:dashed;" if d else ""}"></span>{esc(n)}&nbsp;&nbsp;&nbsp;'
        for n, c, d in items) + '</div>'
