import json, sys, datetime
sys.path.insert(0, "/workspace/pdf-mockups/src")
from common import *

CO = "PurpleHat Demo, LLC"
D = json.load(open("/workspace/cashflow-tab/data.json"))
OPEN, MINC, TOTAL = 71970, 50000, 6
WEEKS = D["weeks"]; W = D["weekly"]; NW = 13
wk_lab = [datetime.date.fromisoformat(w).strftime("%-d %b") for w in WEEKS]
REC = ["card","wholesale_ar","wholesale_new"]
PAY = ["ap_old","summit","loom","courier_pack","marketing","payroll","rent","software","salestax","insurance","office","drawings"]
col = lambda k: W[k]["vals"]
tot_rec = [sum(col(k)[i] for k in REC) for i in range(NW)]
tot_pay = [sum(col(k)[i] for k in PAY) for i in range(NW)]
net = [tot_rec[i]-tot_pay[i] for i in range(NW)]
def roll(nets, o=OPEN):
    op, cl = [], []
    for n in nets:
        op.append(o); o += n; cl.append(o)
    return op, cl
op, cl = roll(net)
assert cl == D["cash_pos"]["base"]["closing"], "base rollforward must match export"
SCN = {}
for s in ("base","downside","upside"):
    nets = D["cash_pos"][s]["net"]; o_, c_ = roll(nets)
    assert c_ == D["cash_pos"][s]["closing"], s
    SCN[s] = (nets, o_, c_)
head = [c-MINC for c in cl]

badges_both = [("real","Real demo data"),("ill","Illustrative")]
badges_ill = [("ill","Illustrative")]

def kpi(l, v, s, vcol=NAVY):
    return f'<div class="kpi"><div class="l">{l}</div><div class="v" style="color:{vcol}">{v}</div><div class="s">{s}</div></div>'

def wk_head(first="Account", last="Total"):
    return ('<thead><tr><th style="width:19%">' + first + '</th>' +
            "".join(f'<th>Wk {i+1}<br><span style="font-weight:500;letter-spacing:0">{wk_lab[i]}</span></th>' for i in range(NW)) +
            (f'<th>{last}</th>' if last else '') + '</tr></thead>')

def row(label, vals, cls="", ind=False, total=None, neg_red=False, dash=True):
    cells = "".join(f'<td class="{"neg" if neg_red and v<0 else ""}">{n0(v, dash)}</td>' for v in vals)
    tc = f'<td style="font-weight:700" class="{"neg" if neg_red and total is not None and total<0 else ""}">{n0(total, dash)}</td>' if total is not None else ""
    return f'<tr class="{cls}"><td class="{"ind" if ind else ""}">{label}</td>{cells}{tc}</tr>'

def sec(label, span): return f'<tr class="sec"><td colspan="{span}">{label}</td></tr>'

# ------------------------------------------------------------------ page 1
def page1():
    lo = min(cl); lw = cl.index(lo)
    kp = ('<div class="kpis">' + kpi("Opening bank", f"${n0(OPEN)}", "31 Dec 2026 · real demo data")
          + kpi("Closing bank, week 13", f"${n0(cl[-1])}", f"w/c {wk_lab[-1]} 2027 · net {n0(sum(net))} over 13 weeks")
          + kpi("Lowest closing bank", f"${n0(lo)}", f"Week {lw+1} (w/c {wk_lab[lw]}) · base case")
          + kpi("Lowest headroom", f"${n0(lo-MINC)}", f"above the ${n0(MINC)} minimum cash", GREEN if lo >= MINC else RED) + '</div>')
    t = ['<table class="t c" style="font-size:7pt">' + wk_head()]
    t.append('<tbody>' + sec("Receipts", 15))
    for k in REC: t.append(row(W[k]["label"], col(k), ind=True, total=sum(col(k))))
    t.append(row("Total receipts", tot_rec, "sub", total=sum(tot_rec)))
    t.append(sec("Payments", 15))
    for k in PAY: t.append(row(W[k]["label"], col(k), ind=True, total=sum(col(k))))
    t.append(row("Total payments", tot_pay, "sub", total=sum(tot_pay)))
    t.append(row("Net cash flow", net, "sub", total=sum(net), neg_red=True, dash=False))
    t.append(row("Opening bank", op, total=op[0], dash=False))
    t.append(row("Closing bank", cl, "net", total=cl[-1], dash=False))
    t.append(row("Headroom vs $50,000 minimum", head, "memo", total=head[-1], neg_red=True, dash=False))
    t.append('</tbody></table>')
    html_t = "".join(t).replace('<td style="height', '<td style="height')
    return page("landscape", header(CO, "Cash flow forecast", "13-week direct forecast · 4 Jan – 29 Mar 2027 · base case", 1, TOTAL, badges_both)
        + kp + '<div class="card-title">13-week direct cash forecast<small>Weeks start on the Monday shown · USD · payments shown as positive amounts</small></div>' + html_t
        + footer("13-week direct cash forecast · opens 31 Dec 2026 · version base · receipts and payments are illustrative"))

# ------------------------------------------------------------------ page 2
def page2():
    ch = chart([f"Wk {i+1} · {wk_lab[i]}" for i in range(NW)], [], minimum=MINC, w=900, h=285,
               bars=cl, value_labels=True)
    hrow = ('<table class="t" style="font-size:7.2pt">' + wk_head("Measure", "") + '<tbody>'
            + row("Closing bank", cl, "net", dash=False) + row("Headroom vs $50,000 minimum", head, "sub", neg_red=True, dash=False) + '</tbody></table>')
    lo = min(cl); lw = cl.index(lo)
    s10 = col("summit")[9]
    notes = (f'<div class="grid2" style="margin-top:4mm"><div class="box note" style="font-size:8pt;color:{INK}"><b style="color:{NAVY}">What drives the low point</b><br>'
             f'Closing bank stays above the ${n0(MINC)} minimum in every week of the base case. The tightest week is week {lw+1} (w/c {wk_lab[lw]}), '
             f'with ${n0(lo)} in the bank, ${n0(lo-MINC)} above the minimum. The step down starts in week 10 (w/c {wk_lab[9]}), when the Summit Supplies balance of ${n0(s10)} is paid.</div>'
             f'<div class="box note" style="font-size:8pt;color:{INK}"><b style="color:{NAVY}">How to read this</b><br>'
             f'Bars are closing bank at the end of each week. The dashed line is the ${n0(MINC)} minimum cash. A bar turns red if closing bank falls below the minimum. '
             f'The base case uses a card-sales factor and a restock factor of 1.00.</div></div>')
    return page("landscape", header(CO, "Cash flow forecast", "13-week closing cash and headroom vs minimum · base case", 2, TOTAL, badges_ill)
        + '<div class="card-title">Closing bank by week<small>Base case · USD</small></div>' + ch + '<div style="height:3mm"></div>' + hrow + notes
        + footer("Minimum cash $50,000 · base case · illustrative"))

# ------------------------------------------------------------------ page 3
def page3():
    names = {"base":("Base",NAVY,None),"downside":("Downside",AMBER,None),"upside":("Upside",GREEN,None)}
    ser = [(names[s][0], names[s][1], SCN[s][2], names[s][2]) for s in SCN]
    ch = chart(wk_lab, ser, minimum=MINC, w=900, h=185)
    lg = legend([(names[s][0], names[s][1], bool(names[s][2])) for s in SCN] + [("Minimum cash", RED, True)])
    fac = {"base":(1.0,1.0),"downside":(0.9,1.1),"upside":(1.05,1.0)}
    t = ['<table class="t" style="font-size:7.2pt">' + wk_head("Closing bank", "Low point") + '<tbody>']
    for s in SCN:
        t.append(row(names[s][0], SCN[s][2], "net" if s=="base" else "", total=min(SCN[s][2]), dash=False))
    t.append(sec("Headroom vs $50,000 minimum", 15))
    for s in SCN:
        h_ = [c-MINC for c in SCN[s][2]]
        t.append(row(names[s][0], h_, ind=True, total=min(h_), neg_red=True, dash=False))
    t.append('</tbody></table>')
    sm = ['<table class="t" style="font-size:7.4pt"><thead><tr><th>Scenario</th><th>Card sales factor</th><th>Restock factor</th><th>Low point</th><th>Week of low point</th><th>Lowest headroom</th><th>Weeks below minimum</th><th>Closing, week 13</th></tr></thead><tbody>']
    for s in SCN:
        c_ = SCN[s][2]; lo = min(c_); lw = c_.index(lo); below = sum(1 for v in c_ if v < MINC)
        sm.append(f'<tr><td style="font-weight:700">{names[s][0]}</td><td>{fac[s][0]:.2f}</td><td>{fac[s][1]:.2f}</td><td>{n0(lo)}</td><td>Wk {lw+1} · {wk_lab[lw]}</td>'
                  f'<td class="{"neg" if lo<MINC else "pos"}">{n0(lo-MINC)}</td><td class="{"neg" if below else ""}">{below if below else "None"}</td><td>{n0(c_[-1])}</td></tr>')
    sm.append('</tbody></table>')
    dn = SCN["downside"][2]; b = [i+1 for i, v in enumerate(dn) if v < MINC]
    note = (f'<div class="note" style="margin-top:2.5mm;font-size:7.6pt">Downside applies a card-sales factor of 0.90 and a restock factor of 1.10; upside uses 1.05 and 1.00. Closing bank falls below the ${n0(MINC)} minimum in weeks {b[0]}–{b[-1]}, '
            f'reaching ${n0(min(dn))} (a ${n0(MINC-min(dn))} shortfall). Upside and base stay above the minimum throughout.</div>')
    return page("landscape", header(CO, "Cash flow forecast", "13-week scenarios · base, downside and upside", 3, TOTAL, badges_ill)
        + '<div class="card-title">Closing bank by scenario<small>USD</small></div>' + lg + ch + '<div style="height:2mm"></div>' + "".join(t)
        + '<div style="height:3mm"></div>' + "".join(sm) + note
        + footer("Downside and upside figures are the exported scenario cash positions · illustrative"))

# ------------------------------------------------------------------ page 4
BR = D["bridge"]
MN = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
mnet = BR["netCashFlow"]["vals"]; mop, mcl = roll(mnet)
assert mcl[-1] == 68841 and min(mcl) == 38092
def page4():
    t = ['<table class="t c" style="font-size:7.3pt"><thead><tr><th style="width:23%">Account</th>' + "".join(f"<th>{m} 27</th>" for m in MN) + '<th>FY 2027</th></tr></thead><tbody>']
    def r(k, label, cls="", ind=True, neg=False):
        v = BR[k]["vals"]; t.append(row(label, v, cls, ind=ind, total=sum(v), neg_red=neg))
    t.append(sec("Operating result", 14)); r("netRevenue","Net revenue"); r("netIncome","Net income", neg=True)
    t.append(sec("Working capital, investing and financing", 14))
    r("changeReceivables","(Increase) / decrease in receivables"); r("changeInventory","(Increase) / decrease in inventory")
    r("changePayables","Increase / (decrease) in payables"); r("capex","Capital expenditure"); r("drawings","Member drawings")
    t.append(row("Net cash flow", mnet, "sub", total=sum(mnet), neg_red=True, dash=False))
    t.append(row("Opening bank", mop, total=mop[0], dash=False))
    t.append(row("Closing bank", mcl, "net", total=mcl[-1], dash=False))
    mh = [c-MINC for c in mcl]
    t.append(row("Headroom vs $50,000 minimum", mh, "memo", total=mh[-1], neg_red=True, dash=False))
    t.append('</tbody></table>')
    ch = chart([m+" 27" for m in MN], [], minimum=MINC, w=900, h=165, bars=mcl, value_labels=True)
    below = [MN[i] for i, v in enumerate(mcl) if v < MINC]
    assert [MN.index(b) for b in below] == list(range(MN.index(below[0]), MN.index(below[-1])+1))
    lo = min(mcl); lm = MN[mcl.index(lo)]
    note = (f'<div class="note" style="margin-top:1.5mm;font-size:7.6pt">Closing bank falls below the ${n0(MINC)} minimum in {below[0]}–{below[-1]} 2027 (red bars). The low point is ${n0(lo)} in {lm}; '
            f'December closes at ${n0(mcl[-1])}. March includes an inventory build of ${n0(abs(BR["changeInventory"]["vals"][2]))} for the spring restock, and April includes the $6,000 website rebuild.</div>')
    return page("landscape", header(CO, "Cash flow forecast", "FY2027 monthly indirect forecast · January – December 2027 · budget fy2027-v1", 4, TOTAL, badges_both)
        + '<div class="card-title">FY2027 monthly cash forecast<small>Opens with the real 31 Dec 2026 bank balance of $71,970 · USD</small></div>' + "".join(t)
        + '<div style="height:2mm"></div><div class="card-title">Closing bank by month</div>' + ch + note
        + footer("FY2027 monthly indirect cash forecast · budget version fy2027-v1 · illustrative apart from the opening bank"))

# ------------------------------------------------------------------ page 5
import openpyxl
WB = openpyxl.load_workbook("/workspace/cashflow-tab/Cashflow_tab.xlsx"); WS = WB.active
RISKS = [(WS.cell(r,2).value, WS.cell(r,4).value, WS.cell(r,5).value) for r in range(237,242)]
ar_tot = sum(sum(v["vals"]) for v in D["ar"].values()); ap_tot = sum(sum(v["vals"]) for v in D["ap"].values())
def checks():
    A = D["actual_2026"]; out = []
    def add(name, rep, exp, note=""): out.append((name, rep, exp, rep-exp, note))
    add("Opening bank vs master balance sheet cash, 31 Dec 2026", OPEN, 71970)
    add("Opening bank vs Dec 2026 closing cash", OPEN, A["2026-12"])
    add("Opening receivables vs master balance sheet", ar_tot, 12500)
    add("Opening payables vs master balance sheet", ap_tot, 8400)
    add("Jul 2026 cash vs master balance sheet", A["2026-07"], 68190)
    add("Dec 2026 cash vs master balance sheet", A["2026-12"], 71970)
    ok13 = all(op[i]+net[i]==cl[i] for i in range(NW)) and all(op[i]==cl[i-1] for i in range(1,NW))
    add("13-week: opening + net = closing, opening = prior closing (all weeks)", 0 if ok13 else 1, 0)
    okm = all(mop[i]+mnet[i]==mcl[i] for i in range(12)) and all(mop[i]==mcl[i-1] for i in range(1,12))
    add("Monthly: opening + net = closing, opening = prior closing (all months)", 0 if okm else 1, 0)
    add("Monthly: FY net cash flow = Dec closing less Jan opening", sum(mnet), mcl[-1]-mop[0])
    add("Monthly December closing (forecast)", mcl[-1], 68841)
    add("Monthly low point (October closing)", min(mcl), 38092)
    comp = [sum(BR[k]["vals"][i] for k in ("netIncome","changeReceivables","changeInventory","changePayables","capex","drawings")) - mnet[i] for i in range(12)]
    assert [i for i, c in enumerate(comp) if c] == [9] and comp[9] == 1
    out.append(("Oct 2027 components vs forecast net cash flow", comp[9], 0, comp[9], "flag"))
    return out
CK = checks()
def page5():
    r = ['<table class="t" style="font-size:7.6pt"><thead><tr><th style="width:3%"></th><th style="width:34%;text-align:left">Item</th><th style="text-align:left">Detail</th></tr></thead><tbody>']
    for lab, tone, det in RISKS:
        r.append(f'<tr><td><span class="dot {tone}"></span></td><td style="font-weight:600;text-align:left;white-space:normal;padding-top:1mm;padding-bottom:1mm">{esc(lab)}</td><td style="white-space:normal;text-align:left;padding-top:1mm;padding-bottom:1mm">{esc(det)}</td></tr>')
    r.append('</tbody></table>')
    c = ['<table class="t" style="font-size:7.4pt"><thead><tr><th>Check</th><th>Report</th><th>Expected</th><th>Diff.</th><th>Status</th></tr></thead><tbody>']
    for name, rep, exp, dif, note in CK:
        st = '<span class="pill draft">Flagged</span>' if note == "flag" else ('<span class="pill ok">OK</span>' if abs(dif) < 0.5 else '<span class="pill bad">Difference</span>')
        c.append(f'<tr><td style="white-space:normal">{esc(name)}</td><td>{n0(rep)}</td><td>{n0(exp)}</td><td>{n0(dif)}</td><td>{st}</td></tr>')
    c.append('</tbody></table>')
    m3 = [mcl[i] for i in range(3)]; w3 = [84050, 78780, 58930]
    assert w3 == [cl[3], cl[7], cl[12]]
    tt = ('<table class="t" style="font-size:7.4pt"><thead><tr><th>Month end</th><th>Jan 27</th><th>Feb 27</th><th>Mar 27</th></tr></thead><tbody>'
          f'<tr><td>Monthly forecast closing</td>{"".join(f"<td>{n0(v)}</td>" for v in m3)}</tr>'
          f'<tr><td>13-week forecast, month end</td>{"".join(f"<td>{n0(v)}</td>" for v in w3)}</tr>'
          f'<tr class="sub"><td>Difference (timing)</td>{"".join(f"<td>{n0(a-b)}</td>" for a, b in zip(m3, w3))}</tr></tbody></table>')
    tnote = ('<div class="note" style="margin-top:1.5mm;font-size:7.4pt">The monthly forecast is indirect and the 13-week forecast is direct, so month ends differ by timing. '
             'The 13-week month ends are taken at weeks 4, 8 and 13 (the week-13 close is 4 Apr).</div>')
    flag = ('<div class="box note" style="margin-top:2mm;font-size:7.6pt;color:%s"><b style="color:%s">$1 rounding flag, October 2027.</b> The change in payables is 1,271 in the export. '
            'With 1,270 the monthly lines would add exactly to the forecast net cash flow of (4,986). It is flagged, not adjusted, and does not affect the $38,092 low point or the $68,841 December close.</div>') % (INK, AMBER)
    return page("landscape", header(CO, "Cash flow forecast", "Key risks and tie-out", 5, TOTAL, badges_both)
        + '<div class="grid2" style="grid-template-columns:1fr 1.15fr;gap:7mm"><div>'
        + '<div class="card-title">Key risks and opportunities<small>From the 13-week export</small></div>' + "".join(r)
        + '<div style="height:3mm"></div><div class="card-title">Monthly vs 13-week tie-out<small>Closing bank</small></div>' + tt + tnote
        + '</div><div><div class="card-title">Tie-out checks<small>Agreed to master balance sheet and rollforwards</small></div>' + "".join(c) + flag + '</div></div>'
        + footer("Tie-out from the exports and the master balance sheet · all checks computed for this report"))

# ------------------------------------------------------------------ page 6
def page6():
    a13 = [WS.cell(r,4).value for r in range(212,222)]
    mon = [(WS.cell(r,2).value, WS.cell(r,4).value) for r in range(227,234)]
    li = "".join(f'<li style="margin-bottom:1.3mm">{esc(x)}</li>' for x in a13)
    mrow = "".join(f'<tr><td>{esc(l)}</td><td>{esc(v) if isinstance(v,str) else (n0(v) if v >= 100 else f"{v:g}")}</td></tr>' for l, v in mon[2:])
    sc = ('<table class="t" style="font-size:7.6pt"><thead><tr><th>Scenario</th><th>Card sales factor</th><th>Restock factor</th></tr></thead><tbody>'
          '<tr><td>Base</td><td>1.00</td><td>1.00</td></tr><tr><td>Downside</td><td>0.90</td><td>1.10</td></tr><tr><td>Upside</td><td>1.05</td><td>1.00</td></tr></tbody></table>')
    return page("landscape", header(CO, "Cash flow forecast", "Basis of preparation", 6, TOTAL, badges_both)
        + '<div class="grid2" style="grid-template-columns:1.5fr 1fr;gap:8mm"><div><div class="card-title">13-week timing assumptions</div>'
        + f'<ol style="font-size:8pt;line-height:1.4;padding-left:5mm;margin:2mm 0">{li}</ol></div><div>'
        + '<div class="card-title">Scenario factors</div>' + sc
        + '<div style="height:4mm"></div><div class="card-title">Monthly forecast assumptions<small>Budget fy2027-v1</small></div>'
        + '<table class="t" style="font-size:7.6pt"><thead><tr><th>Assumption</th><th>Value</th></tr></thead><tbody>' + mrow + '</tbody></table>'
        + '<div class="note" style="margin-top:3mm;font-size:7.6pt">Real demo data: the opening bank of $71,970 at 31 Dec 2026, July to December 2026 closing cash, and the December receivable and payable ageing by name. Everything else is illustrative.</div></div></div>'
        + footer("Basis of preparation · 13-week export (base) and FY2027 monthly export (fy2027-v1)"))

if __name__ == "__main__":
    open("/workspace/pdf-mockups/src/Cashflow_report.html", "w").write(doc([page1(), page2(), page3(), page4(), page5(), page6()]))
    print("built")
