import sys, html
sys.path.insert(0, "/workspace/pdf-mockups/src")
import budget_report as o

NAVY="#1F3864"; SKY="#CCEEFF"; RULE="#D5D8DE"; HAIR="#E7EAEE"; TXT="#4A4F57"; MUTED="#8F9BB1"
RED="#C0392B"; GREEN="#1E7B45"; AMBER="#D98E04"; ROWALT="#F4F6F8"
KPI_BG=["#E8E8E8","#F0F0F0","#F5F5F5","#FAFAFA"]
TOTAL=5; CO="PurpleHat Demo, LLC"
LOGO="file:///workspace/pdf-mockups/src/logo_ph.png"
esc=lambda s: html.escape(str(s))

def n0(v, dash=False):
    if v is None or v=="": return "–" if dash else ""
    if isinstance(v, str): return v
    v=round(v)
    if v==0 and dash: return "–"
    return f"({abs(v):,})" if v<0 else f"{v:,}"

def pct(v, d=1):
    return f"({abs(v)*100:.{d}f}%)" if v<0 else f"{v*100:.{d}f}%"

def cls_signed(v):
    return "neg" if round(v*10000 if abs(v)<1 else v)<0 else ("pos" if round(v*10000 if abs(v)<1 else v)>0 else "")

CSS=f"""
@page portrait {{ size: 210mm 297mm; margin:0; }}
@page landscape {{ size: 297mm 210mm; margin:0; }}
*{{box-sizing:border-box}} html,body{{margin:0;padding:0}}
body{{font-family:'Barlow',sans-serif;color:{NAVY};font-size:9pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.page{{position:relative;overflow:hidden;padding:11mm 14mm 0 14mm;page-break-after:always;break-after:page;background:#fff}}
.page:last-child{{page-break-after:auto;break-after:auto}}
.portrait{{page:portrait;width:210mm;height:296.6mm}}
.landscape{{page:landscape;width:297mm;height:209.6mm}}
.cover{{display:flex;justify-content:space-between;align-items:flex-start}}
.cover .brand{{display:flex;align-items:center;gap:3.2mm}}
.cover img{{height:17mm;width:auto}}
.cover .wm{{font-weight:600;font-size:7.4pt;letter-spacing:.24em;color:{NAVY};text-transform:uppercase}}
.cover .th{{font-size:7.8pt;color:{TXT};margin-top:.8mm}}
.cover .rt{{text-align:right;margin-top:3.5mm}}
.cover .rt b{{font-weight:600;font-size:7.4pt;letter-spacing:.24em;text-transform:uppercase;color:{NAVY}}}
.cover .rt div{{font-size:7pt;color:{TXT};margin-top:1mm}}
.ttl{{margin:3.2mm 0 0 0;font-family:'Barlow Condensed';font-weight:700;font-size:23pt;line-height:1.05;color:{NAVY}}}
.per{{font-size:9pt;color:{NAVY};margin:.8mm 0 2.6mm 0}}
.rulebar{{border-bottom:1.3px solid {NAVY};margin-bottom:3.6mm}}
.chdr{{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid {RULE};padding-bottom:2.6mm;margin-bottom:4.4mm}}
.chdr .l{{display:flex;align-items:center;gap:2.4mm;font-family:'Barlow Condensed';font-weight:700;font-size:11pt;color:{NAVY}}}
.chdr img{{height:7.6mm;width:auto}}
.chdr .r{{font-size:8.2pt;color:{TXT}}}
h2.sec{{margin:0;font-family:'Barlow Condensed';font-weight:700;font-size:14.5pt;color:{NAVY};line-height:1.1}}
.secsub{{font-size:7.8pt;color:{TXT};margin:1.1mm 0 3mm 0}}
h3.st{{margin:0 0 .8mm 0;font-family:'Barlow Condensed';font-weight:700;font-size:12pt;color:{NAVY}}}
.stsub{{font-size:7.4pt;color:{TXT};margin:0 0 2mm 0}}
.foot{{position:absolute;left:14mm;right:14mm;bottom:8mm;border-top:1px solid {RULE};padding-top:2mm;display:flex;justify-content:space-between;font-size:7pt;color:{TXT}}}
.landscape .foot{{bottom:6.5mm}}
.foot b{{font-weight:600;color:{NAVY}}} .foot .sep{{color:{MUTED};margin:0 1.4mm}}
.fnote{{position:absolute;left:14mm;right:14mm;bottom:15mm;font-size:7pt;color:{MUTED}}}
.landscape .fnote{{bottom:13.5mm}}
.kpis{{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin:0 0 4.5mm 0}}
.kpi{{padding:2.6mm 3.6mm 2.4mm 3.6mm}}
.kpi .l{{font-size:6.6pt;font-weight:500;letter-spacing:.09em;text-transform:uppercase;color:{TXT}}}
.kpi .v{{font-family:'Barlow Condensed';font-weight:700;font-size:19pt;line-height:1.15;color:{NAVY}}}
.kpi .s{{font-size:7pt;color:{TXT};line-height:1.35}}
.kpi .s .neg{{color:{RED};font-weight:600}} .kpi .s .pos{{color:{GREEN};font-weight:600}}
table.t{{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;color:{NAVY}}}
table.t th{{font-weight:600;font-size:6.6pt;letter-spacing:.015em;text-transform:uppercase;color:{NAVY};text-align:right;padding:0 2mm 0 1.4mm;white-space:nowrap;vertical-align:bottom;line-height:1.35}}
table.t th .u{{display:block;font-weight:400;font-size:6.3pt;color:{MUTED};text-transform:none;letter-spacing:0}}
table.t th:first-child,table.t th.left{{text-align:left}}
table.t thead tr:last-child th{{border-bottom:1.3px solid {RULE};padding-bottom:1.3mm}}
table.t td{{padding:0 2mm;height:var(--rh,6.1mm);text-align:right;border-bottom:1px solid {HAIR};white-space:nowrap;font-weight:400}}
table.t td:first-child{{text-align:left;padding-left:2.2mm}}
table.t td.ind{{padding-left:6mm}}
table.t td.left{{text-align:left}}
table.t tr.sec td{{font-family:'Barlow Condensed';font-weight:700;font-size:8pt;color:{NAVY};text-align:left;height:var(--rh,6.1mm)}}
table.t tr.sub td{{background:{SKY};font-family:'Barlow Condensed';font-weight:700;color:{NAVY};border-top:1.2px solid {NAVY};border-bottom:1px solid {SKY}}}
table.t tr.tot td{{background:{SKY};font-family:'Barlow Condensed';font-weight:700;color:{NAVY};border-top:1.2px solid {NAVY};border-bottom:1.2px solid {NAVY}}}
table.t td.neg{{color:{RED}}} table.t td.pos{{color:{GREEN}}}
table.t td.b{{font-weight:600}}
.dot2{{display:inline-block;width:2.4mm;height:2.4mm;border-radius:50%;vertical-align:middle}}
.dot2.red{{background:{RED}}} .dot2.amber{{background:{AMBER}}} .dot2.green{{background:{GREEN}}}
.legend{{font-size:7pt;color:{TXT};margin-top:2.2mm;line-height:1.45}}
.legend .dot2{{margin:0 1.2mm 0 3mm}}
.note{{font-size:8pt;line-height:1.5;color:{TXT};border-left:2px solid {NAVY};background:{ROWALT};padding:2.2mm 3.6mm}}
.grid2{{display:grid;grid-template-columns:1fr 1fr;gap:8mm}}
.commentary{{background:{ROWALT};border-left:2px solid {NAVY};padding:3.2mm 4.5mm 1.5mm 4.5mm;margin-bottom:5mm}}
.commentary h3{{margin:0 0 .6mm 0;font-family:'Barlow Condensed';font-weight:700;font-size:9.5pt;color:{NAVY};letter-spacing:.02em;text-transform:uppercase}}
.commentary p{{margin:0 0 3mm 0;line-height:1.5;font-size:8.4pt;color:{NAVY}}}
.tl{{border-left:2px solid {RULE};margin-left:1.6mm;padding-left:4.5mm}}
.tl .it{{position:relative;margin-bottom:3.6mm}}
.tl .it:before{{content:'';position:absolute;left:-5.7mm;top:1.1mm;width:2.4mm;height:2.4mm;border-radius:50%;background:{NAVY}}}
.tl .it.pend:before{{background:#fff;border:1.5px solid {AMBER}}}
.tl .it .w{{font-weight:600;color:{NAVY};font-size:8.4pt}}
.tl .it .d{{color:{TXT};font-size:7.4pt;margin-top:.3mm}}
.pill{{display:inline-block;font-size:6.2pt;font-weight:700;letter-spacing:.07em;text-transform:uppercase;padding:.5mm 2mm;border-radius:9px}}
.pill.ok{{background:#DDF1E4;color:{GREEN}}} .pill.draft{{background:#FBEBC8;color:#9A6700}}
"""

def foot(n, left_note=None):
    fn=f'<div class="fnote">{esc(left_note)}</div>' if left_note else ""
    return fn+f'<div class="foot"><span><b>Purple Hat</b><span class="sep">·</span>{CO}</span><span>{n} / {TOTAL}</span></div>'

def cover(period, right="Budget report"):
    return (f'<div class="cover"><div class="brand"><img src="{LOGO}"><div><div class="wm">Purple Hat</div><div class="th">Thinking Hat</div></div></div>'
            f'<div class="rt"><b>{right}</b><div>Generated 28 Nov 2026 · USD</div></div></div>'
            f'<div class="ttl">{CO}</div><div class="per">{esc(period)}</div><div class="rulebar"></div>')

def chdr(right):
    return f'<div class="chdr"><div class="l"><img src="{LOGO}">{CO}</div><div class="r">{esc(right)}</div></div>'

def page(kind, inner):
    return f'<section class="page {kind}">{inner}</section>'

def secT(t, sub):
    return f'<h2 class="sec">{esc(t)}</h2><div class="secsub">{sub}</div>'

# ---------------- data
LINES=o.LINES
LBL=o.LBL
var=o.var
ACCOUNT_KEYS=[k for k,l,t,kd in LINES if t=="in"]

def flag_counts(rag):
    reds=sum(1 for k in ACCOUNT_KEYS if rag.get(k)=="red")
    amb=sum(1 for k in ACCOUNT_KEYS if rag.get(k)=="amber")
    n=len(ACCOUNT_KEYS)
    return reds, amb, n-reds-amb, n

def kpi_cards(a, b, rag):
    nr_v=var("rev", a["net_revenue"], b["net_revenue"])
    gm_a=a["gross_profit"]/a["net_revenue"]; gm_b=b["gross_profit"]/b["net_revenue"]
    ni_v=var("rev", a["net_income"], b["net_income"])
    reds,amb,grn,n=flag_counts(rag)
    def sub(v, p):
        return f'Budget ${n0(p)}<br><span class="{cls_signed(v)}">{n0(v)} · {pct(v/abs(p))} vs budget</span>'
    cards=[
        ("Net revenue", f"${n0(a['net_revenue'])}", sub(nr_v, b["net_revenue"]), NAVY),
        ("Gross margin", f"{gm_a*100:.1f}%", f'Budget {gm_b*100:.1f}%<br><span class="{cls_signed(gm_a-gm_b)}">{(gm_a-gm_b)*100:+.1f} pts vs budget</span>', NAVY),
        ("Net income", f"${n0(a['net_income'])}", sub(ni_v, b["net_income"]), NAVY),
        ("Lines flagged red", str(reds), f"of {n} account lines<br>{amb} amber · {grn} green", RED if reds else NAVY),
    ]
    return '<div class="kpis">'+"".join(
        f'<div class="kpi" style="background:{KPI_BG[i]}"><div class="l">{l}</div><div class="v" style="color:{c}">{v}</div><div class="s">{s}</div></div>'
        for i,(l,v,s,c) in enumerate(cards))+'</div>'

def bva_table(a, b, rag):
    o_=['<table class="t" style="font-size:8.2pt;--rh:6.15mm"><thead><tr>'
        '<th class="left" style="width:40%">Account<span class="u">&nbsp;</span></th>'
        '<th>Actual<span class="u">$</span></th><th>Budget<span class="u">$</span></th>'
        '<th>Variance<span class="u">$</span></th><th>Variance<span class="u">%</span></th>'
        '<th style="text-align:center">Flag<span class="u">&nbsp;</span></th></tr></thead><tbody>']
    for key,label,typ,kind in LINES:
        if typ=="sec":
            o_.append(f'<tr class="sec"><td colspan="6">{label}</td></tr>'); continue
        v=var(kind,a[key],b[key]); vp=v/abs(b[key]) if b[key] else 0
        c=cls_signed(v)
        rowcls="tot" if typ=="net" else ("sub" if typ=="sub" else "")
        o_.append(f'<tr class="{rowcls}"><td class="{"ind" if typ=="in" else ""}">{label}</td>'
                  f'<td>{n0(a[key])}</td><td>{n0(b[key])}</td><td class="{c}">{n0(v)}</td><td class="{c}">{pct(vp)}</td>'
                  f'<td style="text-align:center"><span class="dot2 {rag[key]}"></span></td></tr>')
    o_.append('</tbody></table>')
    o_.append('<div class="legend">Variance: positive is favourable. Revenue and profit = actual − budget; costs = budget − actual. Flag:'
              '<span class="dot2 green"></span>within threshold<span class="dot2 amber"></span>watch<span class="dot2 red"></span>red (over 5% and over $1,000 adverse).</div>')
    return "".join(o_)

def fy27_table(t):
    months=o.MONTHS
    rows=['<table class="t" style="font-size:7.2pt;--rh:4.55mm"><thead><tr><th class="left" style="width:22%">Account<span class="u">&nbsp;</span></th>'
          +"".join(f'<th>{m}<span class="u">$</span></th>' for m in months)+'<th>FY 2027<span class="u">$</span></th></tr></thead><tbody>']
    for key,label,typ,kind in LINES:
        if typ=="sec":
            rows.append(f'<tr class="sec"><td colspan="14">{label}</td></tr>'); continue
        cells="".join(f'<td>{n0(v)}</td>' for v in t[key])
        rowcls="tot" if typ=="net" else ("sub" if typ=="sub" else "")
        rows.append(f'<tr class="{rowcls}"><td class="{"ind" if typ=="in" else ""}">{label}</td>{cells}<td class="b">{n0(sum(t[key]))}</td></tr>')
    rows.append('</tbody></table>')
    return "".join(rows)

# ---------------- pages
def page_bva(n, a, b, rag, reason, title, period, kind, is_cover=False):
    notes=""
    if reason:
        bits=" ".join(f"{LBL[k]} — {esc(v)}" for k,v in reason.items())
        notes=f'<div class="note" style="margin-top:3mm"><b>Reason noted:</b> {bits}</div>'
    head=cover(f"Budget versus actual · {period}") if is_cover else chdr(f"Budget versus actual · {period}")
    return page(kind, head+kpi_cards(a,b,rag)+secT(title, f"{CO} · Budget versus actual · USD")+bva_table(a,b,rag)+notes
                +foot(n, "Actuals agreed to the master P&L · Budget version fy2026-v2"))

def page_commentary(n):
    cm="".join(f'<h3>{esc(r["label"])}</h3><p>{esc(r["text"])}</p>' for r in o.comm)
    v={r["line_key"]: r for r in o.vers}
    items=[
      ("FY2026 v2 budget approved", o.fdate(v["fy2026-v2"]["approved_at"])+" · locked · preparer and reviewer not recorded", ""),
      ("FY2027 v1 prepared — "+v["fy2027-v1"]["prepared_by"], o.fdate(v["fy2027-v1"]["prepared_at"]), ""),
      ("FY2027 v1 reviewed — "+v["fy2027-v1"]["reviewed_by"], o.fdate(v["fy2027-v1"]["reviewed_at"]), ""),
      ("Budget-versus-actual report exported", "28 Nov 2026, 15:36 SAST · December 2026 · budget fy2026-v2", ""),
      ("FY2027 v1 approved — "+v["fy2027-v1"]["approved_by"], o.fdate(v["fy2027-v1"]["approved_at"])+" · recorded as approved, dated after this report", "pend"),
      ("FY2027 Q1 reforecast prepared — "+v["fy2027-q1-rf"]["prepared_by"], o.fdate(v["fy2027-q1-rf"]["prepared_at"])+" · draft, not yet reviewed or approved", "pend"),
      ("Commentary", "Draft text from the export · author and reviewer not recorded", "pend"),
    ]
    tl='<div class="tl">'+"".join(f'<div class="it {c}"><div class="w">{esc(w)}</div><div class="d">{esc(d)}</div></div>' for w,d,c in items)+'</div>'
    thr=o.thr
    th=(f'<table class="t" style="font-size:8pt;--rh:7mm"><thead><tr><th class="left">Flag rule (from export)</th><th>Setting</th></tr></thead><tbody>'
        f'<tr><td>Green when variance is at or under</td><td>{thr["green_max_abs_pct"]}% or under ${n0(thr["green_or_abs_amount_below"])}</td></tr>'
        f'<tr><td>Amber up to</td><td>{thr["amber_max_abs_pct"]}%</td></tr>'
        f'<tr><td>Red above</td><td>{thr["red_min_abs_pct"]}% and over ${n0(thr["red_and_abs_amount_above"])}</td></tr>'
        f'<tr><td>Favourable variance is green</td><td>{thr["favourable_is_green"]}</td></tr></tbody></table>')
    return page("portrait", chdr("Commentary and review trail · December 2026 · FY2026 v2")
        +secT("Variance commentary", f"{CO} · Draft · December 2026")
        +f'<div class="commentary">{cm}</div>'
        +f'<div class="grid2"><div><h3 class="st">Review trail</h3>{tl}</div><div><h3 class="st">Flag thresholds</h3><div class="stsub">From the export</div>{th}</div></div>'
        +foot(n, "Review trail from the Versions sheet and export metadata; no extra approvals have been inferred"))

def page_setup_a(n):
    t=o.V1; fy_nr=sum(t["net_revenue"]); fy_ni=sum(t["net_income"]); fy_gm=sum(t["gross_profit"])/fy_nr
    cards=[
        ("FY2027 net revenue", f"${n0(fy_nr)}", f'FY2026 actual ${n0(712800)} · <span class="pos">+{(fy_nr/712800-1)*100:.1f}%</span>', NAVY),
        ("Gross margin", f"{fy_gm*100:.1f}%", "Driver 34.6%<br>Seasonality: Jul–Dec 2026 actual curve", NAVY),
        ("Net income", f"${n0(fy_ni)}", f'FY2026 actual ${n0(19070)} · <span class="pos">+{n0(fy_ni-19070)}</span>', NAVY),
        ("Version status", '<span style="font-size:16pt">FY2027 v1</span>', '<span class="pill ok">Approved</span> locked<br>Owner (demo)', NAVY),
    ]
    kp='<div class="kpis">'+"".join(
        f'<div class="kpi" style="background:{KPI_BG[i]}"><div class="l">{l}</div><div class="v" style="color:{c}">{v}</div><div class="s">{s}</div></div>'
        for i,(l,v,s,c) in enumerate(cards))+'</div>'
    return page("landscape", chdr("Setup and approval · FY2027 budget v1 by month")
        +kp+secT("FY2027 budget v1", f"{CO} · Monthly budget by line · USD")+fy27_table(t)
        +foot(n, "FY2027 budget workbook · version fy2027-v1"))

def page_setup_b(n):
    def drv_label(lab):
        return lab.replace(" (REAL)", "")
    dr=['<table class="t" style="font-size:7.6pt;--rh:4.7mm"><thead><tr><th class="left">Driver</th><th>FY2026</th><th>FY2027</th></tr></thead><tbody>']
    for r in o.drv:
        dr.append(f'<tr><td>{esc(drv_label(r["label"]))}</td><td>{esc(o.fmt_driver(r["line_key"], r["fy2026"]))}</td><td>{esc(o.fmt_driver(r["line_key"], r["fy2027"]))}</td></tr>')
    dr.append('</tbody></table>')
    vt=['<table class="t" style="font-size:7.6pt;--rh:6.2mm"><thead><tr><th class="left">Version</th><th style="text-align:center">Status</th><th style="text-align:center">Locked</th><th class="left">Prepared</th><th class="left">Reviewed</th><th class="left">Approved</th></tr></thead><tbody>']
    for r in o.vers:
        pill=f'<span class="pill {"ok" if r["status"]=="approved" else "draft"}">{r["status"]}</span>'
        def who(by, at):
            return (f'{esc(by)} · {o.fdate(at)}' if by else (o.fdate(at) if at else "–"))
        vt.append(f'<tr><td class="b">{esc(r["label"])}</td><td style="text-align:center">{pill}</td><td style="text-align:center">{r["locked"]}</td>'
                  f'<td class="left">{who(r["prepared_by"], r["prepared_at"])}</td><td class="left">{who(r["reviewed_by"], r["reviewed_at"])}</td><td class="left">{who(r["approved_by"], r["approved_at"])}</td></tr>')
    vt.append('</tbody></table>')
    rows=[("Total net revenue","net_revenue"),("Gross profit","gross_profit"),("Total operating expenses","opex"),("Net income","net_income")]
    q=['<table class="t" style="font-size:7.6pt;--rh:5.4mm"><thead><tr><th class="left">Line<span class="u">&nbsp;</span></th><th>Jan Δ<span class="u">$</span></th><th>Feb Δ<span class="u">$</span></th><th>Mar Δ<span class="u">$</span></th><th>Q1 v1<span class="u">$</span></th><th>Q1 reforecast<span class="u">$</span></th><th>Change<span class="u">$</span></th></tr></thead><tbody>']
    for lab,k in rows:
        d=[o.RF[k][i]-o.V1[k][i] for i in range(3)]; a1=sum(o.V1[k][:3]); a2=sum(o.RF[k][:3])
        cell=lambda v: f'<td class="{cls_signed(v)}">{n0(v, True)}</td>'
        q.append(f'<tr class="{"tot" if k=="net_income" else ""}"><td>{lab}</td>{"".join(cell(x) for x in d)}<td>{n0(a1)}</td><td>{n0(a2)}</td>{cell(a2-a1)}</tr>')
    q.append('</tbody></table>')
    fy_diff=sum(o.RF["net_income"])-sum(o.V1["net_income"])
    note=(f'<div class="note" style="margin-top:2mm;font-size:7.6pt;padding:1.8mm 3.2mm">April–December are unchanged from v1, so the full-year net income reduction is the same as Q1: ${abs(fy_diff):,}. '
          f'The reforecast is a draft: it is not locked and has no reviewer or approver yet.</div>')
    foot_note="Note: the FY2027 v1 approval is recorded as 30 Nov 2026 and the Q1 reforecast as prepared on 8 Jan 2027, both after this report was generated (28 Nov 2026). They are shown as recorded in the source workbook."
    return page("landscape", chdr("Setup and approval · versions, drivers and Q1 reforecast")
        +'<h3 class="st">Versions and approval status</h3>'+"".join(vt)
        +f'<div class="grid2" style="margin-top:4.5mm;grid-template-columns:1.05fr 1fr;gap:8mm"><div><h3 class="st">Budget drivers</h3><div class="stsub">FY2027 v1</div>{"".join(dr)}</div>'
        +f'<div><h3 class="st">Q1 reforecast vs v1</h3><div class="stsub">Draft · January–March only</div>{"".join(q)}{note}</div></div>'
        +foot(n, foot_note))

def build():
    ps=[]
    a,b,rag,reason=o.bva("BvA_Month")
    assert flag_counts(rag)[0]==1, flag_counts(rag)
    ps.append(page_bva(1,a,b,rag,reason,"December 2026 · FY2026 v2","December 2026 · FY2026 v2","portrait",is_cover=True))
    a,b,rag,reason=o.bva("BvA_YTD")
    ps.append(page_bva(2,a,b,rag,reason,"Year to date · January–December 2026 · FY2026 v2","Year to date · FY2026 v2","portrait"))
    ps += [page_commentary(3), page_setup_a(4), page_setup_b(5)]
    open("/workspace/pdf-mockups/src/Budget_report_v2.html","w").write(
        f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{"".join(ps)}</body></html>')
    print("built")

if __name__=="__main__":
    build()
