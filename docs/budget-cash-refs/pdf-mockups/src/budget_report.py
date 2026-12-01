import json, openpyxl, sys
sys.path.insert(0, "/workspace/pdf-mockups/src")
from common import *

CO = "PurpleHat Demo, LLC"
D = json.load(open("/workspace/budget-tab/data.json"))
BVA = "/home/box/agent-data/agents/6c83d722-107f-4fb8-b705-95ec23f3e9fb/attachments/205f5c3d17a4a23323a4b085a3c6feddbc3a362cc2cf5cefa535b04497d0957b.xlsx"
BUD = "/home/box/agent-data/agents/6c83d722-107f-4fb8-b705-95ec23f3e9fb/attachments/781b45c05bebbdd80da5e2f99030c8cb3989f28d4cb20c5e10fd728c8c868f20.xlsx"
wb = openpyxl.load_workbook(BVA); wbb = openpyxl.load_workbook(BUD)

def sheet_rows(ws):
    hdr = [c.value for c in ws[1]]
    return [dict(zip(hdr, [c.value for c in r])) for r in ws.iter_rows(min_row=2)]

# ---- BvA from source (actual, budget, rag, reason), values recomputed from the tab data for totals
LINES = [  # key, label, type, kind(rev|cost|profit)
 (None,"Revenue","sec",None),
 ("online_product_sales","Online product sales","in","rev"),("shipping_income","Shipping income","in","rev"),
 ("returns_and_refunds","Returns and refunds","in","rev"),("net_revenue","Total net revenue","sub","rev"),
 (None,"Cost of goods sold","sec",None),
 ("product_purchases","Product purchases","in","cost"),("fulfilment_and_courier","Fulfilment and courier","in","cost"),
 ("payment_processing_fees","Payment processing fees","in","cost"),("packaging","Packaging","in","cost"),
 ("cogs","Total cost of goods sold","sub","cost"),("gross_profit","Gross profit","sub","rev"),
 (None,"Operating expenses","sec",None),
 ("marketing","Marketing and advertising","in","cost"),("software","Software and platform fees","in","cost"),
 ("wages","Wages","in","cost"),("warehouse_rent","Warehouse rent","in","cost"),("insurance","Insurance","in","cost"),
 ("office","Office and administration","in","cost"),("opex","Total operating expenses","sub","cost"),
 ("net_income","Net income","net","rev"),
]
def bva(sheet):
    rows = {r["line_key"]: r for r in sheet_rows(wb[sheet])}
    # actual / budget: inputs from source file; totals computed here (source totals are formulas without cached values)
    a = {k: rows[k]["actual"] for k in rows if rows[k]["row_type"] == "input"}
    b = {k: rows[k]["budget"] for k in rows if rows[k]["row_type"] == "input"}
    for d in (a, b):
        d["net_revenue"] = d["online_product_sales"] + d["shipping_income"] + d["returns_and_refunds"]
        d["cogs"] = sum(d[k] for k in ("product_purchases","fulfilment_and_courier","payment_processing_fees","packaging"))
        d["gross_profit"] = d["net_revenue"] - d["cogs"]
        d["opex"] = sum(d[k] for k in ("marketing","software","wages","warehouse_rent","insurance","office"))
        d["net_income"] = d["gross_profit"] - d["opex"]
    rag = {k: rows[k]["rag"] for k in rows}
    reason = {k: rows[k]["reason"] for k in rows if rows[k]["reason"]}
    return a, b, rag, reason

def var(kind, a, b):
    return (a - b) if kind == "rev" else (b - a)

def kpi_cards(a, b, rag):
    nr_v = var("rev", a["net_revenue"], b["net_revenue"])
    gm_a, gm_b = a["gross_profit"]/a["net_revenue"], b["gross_profit"]/b["net_revenue"]
    ni_v = var("rev", a["net_income"], b["net_income"])
    reds = sum(1 for v in rag.values() if v == "red"); amb = sum(1 for v in rag.values() if v == "amber"); n = len(rag)
    def sub(v, p): return f'Budget ${n0(p)}<br><span class="{cls_signed(v)}">{n0(v)} · {pct(v/abs(p))} vs budget</span>'
    return f"""<div class="kpis">
<div class="kpi"><div class="l">Net revenue</div><div class="v">${n0(a['net_revenue'])}</div><div class="s">{sub(nr_v, b['net_revenue'])}</div></div>
<div class="kpi"><div class="l">Gross margin</div><div class="v">{gm_a*100:.1f}%</div><div class="s">Budget {gm_b*100:.1f}%<br><span class="{cls_signed(gm_a-gm_b)}">{(gm_a-gm_b)*100:+.1f} pts vs budget</span></div></div>
<div class="kpi"><div class="l">Net income</div><div class="v">${n0(a['net_income'])}</div><div class="s">{sub(ni_v, b['net_income'])}</div></div>
<div class="kpi"><div class="l">Lines flagged red</div><div class="v" style="color:{RED if reds else NAVY}">{reds}</div><div class="s">of {n} lines<br>{amb} amber · {n-reds-amb} green</div></div>
</div>"""

def bva_table(a, b, rag):
    o = ['<table class="t"><thead><tr><th style="width:40%">Account</th><th>Actual $</th><th>Budget $</th><th>Variance $</th><th>Variance %</th><th style="text-align:center">Flag</th></tr></thead><tbody>']
    for key, label, typ, kind in LINES:
        if typ == "sec":
            o.append(f'<tr class="sec"><td colspan="6">{label}</td></tr>'); continue
        v = var(kind, a[key], b[key]); vp = v/abs(b[key]) if b[key] else 0
        c = cls_signed(v)
        o.append(f'<tr class="{typ if typ!="in" else ""}"><td class="{"ind" if typ=="in" else ""}">{label}</td>'
                 f'<td>{n0(a[key])}</td><td>{n0(b[key])}</td><td class="{c}">{n0(v)}</td><td class="{c}">{pct(vp)}</td>'
                 f'<td style="text-align:center"><span class="dot {rag[key]}"></span></td></tr>')
    o.append('</tbody></table>')
    o.append(f'<div class="legend">Variance: positive is favourable. Revenue and profit = actual − budget; costs = budget − actual. Flag:'
             f'<span class="dot green"></span>within threshold<span class="dot amber"></span>watch<span class="dot red"></span>red (over 5% and over $1,000 adverse).</div>')
    return "".join(o)

# ------------------------------------------------------------ FY2027 budget helpers
MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
def totals(m):
    t = {k: list(v) for k, v in m.items()}
    z = range(12)
    t["net_revenue"] = [m["online_product_sales"][i]+m["shipping_income"][i]+m["returns_and_refunds"][i] for i in z]
    t["cogs"] = [sum(m[k][i] for k in ("product_purchases","fulfilment_and_courier","payment_processing_fees","packaging")) for i in z]
    t["gross_profit"] = [t["net_revenue"][i]-t["cogs"][i] for i in z]
    t["opex"] = [sum(m[k][i] for k in ("marketing","software","wages","warehouse_rent","insurance","office")) for i in z]
    t["net_income"] = [t["gross_profit"][i]-t["opex"][i] for i in z]
    return t
V1, RF = totals(D["budget_2027_v1"]), totals(D["budget_2027_q1rf"])

def fy27_table(t):
    o = ['<table class="t" style="font-size:7.4pt"><thead><tr><th style="width:21%">Account</th>' + "".join(f"<th>{m}</th>" for m in MONTHS) + '<th>FY 2027</th></tr></thead><tbody>']
    for key, label, typ, kind in LINES:
        if typ == "sec":
            o.append(f'<tr class="sec"><td colspan="14" style="height:4.4mm">{label}</td></tr>'); continue
        cells = "".join(f'<td class="{"neg" if v<0 and typ=="in" and False else ""}">{n0(v)}</td>' for v in t[key])
        o.append(f'<tr class="{typ if typ!="in" else ""}"><td class="{"ind" if typ=="in" else ""}" style="height:4.7mm">{label}</td>{cells}<td style="font-weight:700">{n0(sum(t[key]))}</td></tr>')
    o.append('</tbody></table>')
    return "".join(o)

def fmt_driver(key, v):
    if v is None or v == "": return "–"
    if isinstance(v, str): return v
    if key in ("wages_monthly","wages_monthly_oct_dec","fy2026_net_revenue","fy2026_net_income"): return f"${n0(v)}"
    if key == "target_roas": return f"{v:.1f}×"
    return f"{v:g}%"

drv = sheet_rows(wbb["Drivers"]); vers = sheet_rows(wbb["Versions"])
thr = {r["line_key"]: r["value"] for r in sheet_rows(wb["Thresholds"])}
comm = sheet_rows(wb["Commentary"])

def fdate(s):
    import datetime
    return datetime.date.fromisoformat(s).strftime("%-d %b %Y") if s else "–"

TOTAL = 5
CO_T = "Budgets"
badges_both = [("real", "Real demo data"), ("ill", "Illustrative")]
badges_ill = [("ill", "Illustrative")]

# ---------------------------------------------------------------- pages
def page_bva(n, a, b, rag, reason, period, tag):
    sub = f'<div class="card-title">{period}<small>Budget versus actual · USD</small></div>'
    notes = ""
    if reason:
        notes = '<div class="note" style="margin-top:2mm"><b>Reason noted:</b> ' + " ".join(f"{LBL[k]} — {esc(v)}" for k, v in reason.items()) + '</div>'
    return page("portrait", header(CO, "Budgets", f"Budget versus actual · {tag}", n, TOTAL, badges_both)
        + kpi_cards(a, b, rag) + sub + bva_table(a, b, rag) + notes
        + footer("Actuals: real demo data agreed to the master P&L · Budget version fy2026-v2 (illustrative)"))
LBL = {k: l for k, l, t, kd in LINES if k}

def page_commentary(n):
    cm = "".join(f'<h3>{esc(r["label"])}</h3><p>{esc(r["text"])}</p>' for r in comm)
    # review trail
    v = {r["line_key"]: r for r in vers}
    items = [
      ("FY2026 v2 budget approved", fdate(v["fy2026-v2"]["approved_at"]) + " · locked · preparer and reviewer not recorded", "", ""),
      ("FY2027 v1 prepared — " + v["fy2027-v1"]["prepared_by"], fdate(v["fy2027-v1"]["prepared_at"]), "", ""),
      ("FY2027 v1 reviewed — " + v["fy2027-v1"]["reviewed_by"], fdate(v["fy2027-v1"]["reviewed_at"]), "", ""),
      ("Budget-versus-actual report exported", "28 Nov 2026, 15:36 SAST · December 2026 · budget fy2026-v2", "", ""),
      ("FY2027 v1 approved — " + v["fy2027-v1"]["approved_by"], fdate(v["fy2027-v1"]["approved_at"]) + " · recorded as approved, dated after this report", "pend", ""),
      ("FY2027 Q1 reforecast prepared — " + v["fy2027-q1-rf"]["prepared_by"], fdate(v["fy2027-q1-rf"]["prepared_at"]) + " · draft, not yet reviewed or approved", "pend", ""),
      ("Commentary", "Draft text from the export · author and reviewer not recorded", "pend", ""),
    ]
    tl = '<div class="tl">' + "".join(f'<div class="it {c}"><div class="w">{esc(w)}</div><div class="d">{esc(d)}</div></div>' for w, d, c, _ in items) + '</div>'
    th = (f'<table class="t"><thead><tr><th>Flag rule (from export)</th><th>Setting</th></tr></thead><tbody>'
          f'<tr><td>Green when variance is at or under</td><td>{thr["green_max_abs_pct"]}% or under ${n0(thr["green_or_abs_amount_below"])}</td></tr>'
          f'<tr><td>Amber up to</td><td>{thr["amber_max_abs_pct"]}%</td></tr>'
          f'<tr><td>Red above</td><td>{thr["red_min_abs_pct"]}% and over ${n0(thr["red_and_abs_amount_above"])}</td></tr>'
          f'<tr><td>Favourable variance is green</td><td>{thr["favourable_is_green"]}</td></tr></tbody></table>')
    return page("portrait", header(CO, "Budgets", "Commentary and review trail · December 2026 · FY2026 v2", n, TOTAL, badges_both)
        + f'<div class="card-title">Variance commentary<small>Draft · December 2026</small></div><div class="box commentary" style="margin-bottom:4mm">{cm}</div>'
        + f'<div class="grid2"><div><div class="card-title">Review trail</div>{tl}</div><div><div class="card-title">Flag thresholds</div>{th}</div></div>'
        + footer("Review trail from the Versions sheet and export metadata; no extra approvals have been inferred"))

def page_setup_a(n):
    t = V1; fy_nr = sum(t["net_revenue"]); fy_ni = sum(t["net_income"]); fy_gm = sum(t["gross_profit"])/fy_nr
    kp = f"""<div class="kpis">
<div class="kpi"><div class="l">FY2027 net revenue</div><div class="v">${n0(fy_nr)}</div><div class="s">FY2026 actual ${n0(712800)} · <span class="pos">+{(fy_nr/712800-1)*100:.1f}%</span></div></div>
<div class="kpi"><div class="l">Gross margin</div><div class="v">{fy_gm*100:.1f}%</div><div class="s">Driver 34.6%<br>Seasonality: Jul–Dec 2026 actual curve</div></div>
<div class="kpi"><div class="l">Net income</div><div class="v">${n0(fy_ni)}</div><div class="s">FY2026 actual ${n0(19070)} · <span class="pos">+{n0(fy_ni-19070)}</span></div></div>
<div class="kpi"><div class="l">Version status</div><div class="v" style="font-size:16pt">FY2027 v1</div><div class="s"><span class="pill ok">Approved</span> locked<br>Owner (demo)</div></div></div>"""
    return page("landscape", header(CO, "Budgets", "Setup and approval · FY2027 budget v1 by month", n, TOTAL, badges_ill)
        + kp + f'<div class="card-title">FY2027 budget v1<small>Monthly budget by line · USD</small></div>' + fy27_table(t)
        + footer("FY2027 budget workbook · version fy2027-v1 · all FY2027 figures are illustrative"))

def page_setup_b(n):
    dr = ['<table class="t"><thead><tr><th>Driver</th><th>FY2026</th><th>FY2027</th></tr></thead><tbody>']
    for r in drv:
        dr.append(f'<tr><td>{esc(r["label"])}</td><td>{esc(fmt_driver(r["line_key"], r["fy2026"]))}</td><td>{esc(fmt_driver(r["line_key"], r["fy2027"]))}</td></tr>')
    dr.append('</tbody></table>')
    vt = ['<table class="t"><thead><tr><th>Version</th><th style="text-align:center">Status</th><th style="text-align:center">Locked</th><th style="text-align:left">Prepared</th><th style="text-align:left">Reviewed</th><th style="text-align:left">Approved</th></tr></thead><tbody>']
    for r in vers:
        pill = f'<span class="pill {"ok" if r["status"]=="approved" else "draft"}">{r["status"]}</span>'
        def who(by, at): return (f'{esc(by)} · {fdate(at)}' if by else (fdate(at) if at else "–"))
        vt.append(f'<tr><td style="font-weight:700">{esc(r["label"])}</td><td style="text-align:center">{pill}</td><td style="text-align:center">{r["locked"]}</td>'
                  f'<td style="text-align:left">{who(r["prepared_by"], r["prepared_at"])}</td><td style="text-align:left">{who(r["reviewed_by"], r["reviewed_at"])}</td><td style="text-align:left">{who(r["approved_by"], r["approved_at"])}</td></tr>')
    vt.append('</tbody></table>')
    # Q1 reforecast vs v1
    rows = [("Total net revenue","net_revenue"),("Gross profit","gross_profit"),("Total operating expenses","opex"),("Net income","net_income")]
    q = ['<table class="t"><thead><tr><th>Line</th><th>Jan Δ</th><th>Feb Δ</th><th>Mar Δ</th><th>Q1 v1</th><th>Q1 reforecast</th><th>Change</th></tr></thead><tbody>']
    for lab, k in rows:
        d = [RF[k][i]-V1[k][i] for i in range(3)]; a1 = sum(V1[k][:3]); a2 = sum(RF[k][:3])
        cell = lambda v: f'<td class="{cls_signed(v)}">{n0(v, True)}</td>'
        q.append(f'<tr class="{"net" if k=="net_income" else ""}"><td>{lab}</td>{"".join(cell(x) for x in d)}<td>{n0(a1)}</td><td>{n0(a2)}</td>{cell(a2-a1)}</tr>')
    q.append('</tbody></table>')
    fy_diff = sum(RF["net_income"]) - sum(V1["net_income"])
    return page("landscape", header(CO, "Budgets", "Setup and approval · versions, drivers and Q1 reforecast", n, TOTAL, badges_ill)
        + f'<div class="card-title">Versions and approval status</div>' + "".join(vt)
        + f'<div class="grid2" style="margin-top:5mm"><div><div class="card-title">Budget drivers<small>FY2027 v1</small></div>{"".join(dr)}</div>'
        + f'<div><div class="card-title">Q1 reforecast vs v1<small>Draft · January–March only</small></div>{"".join(q)}'
        + f'<div class="note" style="margin-top:2mm">April–December are unchanged from v1, so the full-year net income reduction is the same as Q1: ${abs(fy_diff):,}. The reforecast is a draft: it is not locked and has no reviewer or approver yet.</div></div></div>'
        + f'<div class="note" style="margin-top:4mm">Note: the FY2027 v1 approval is recorded as 30 Nov 2026 and the Q1 reforecast as prepared on 8 Jan 2027, both after this report was generated (28 Nov 2026). They are shown as recorded in the source workbook.</div>'
        + footer("Versions and Drivers sheets from the FY2027 budget workbook · illustrative"))

def build():
    ps = []
    a, b, rag, reason = bva("BvA_Month"); ps.append(page_bva(1, a, b, rag, reason, "December 2026 · FY2026 v2", "Month"))
    a, b, rag, reason = bva("BvA_YTD");   ps.append(page_bva(2, a, b, rag, reason, "Year to date · January–December 2026 · FY2026 v2", "Year to date"))
    ps += [page_commentary(3), page_setup_a(4), page_setup_b(5)]
    open("/workspace/pdf-mockups/src/Budget_report.html", "w").write(doc(ps))

if __name__ == "__main__":
    build(); print("built")
