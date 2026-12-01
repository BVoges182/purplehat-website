import sys, math, datetime, html
sys.path.insert(0, "/workspace/pdf-mockups/src")
import cashflow_report as o          # data only (D, W, cl, op, net, SCN, mcl, mop, mnet, BR, CK, RISKS, WS)

NAVY="#1F3864"; SKY="#CCEEFF"; RULE="#D5D8DE"; HAIR="#E7EAEE"; TXT="#4A4F57"; MUTED="#8F9BB1"
RED="#C0392B"; GREEN="#1E7B45"; AMBER="#D98E04"; ROWALT="#F4F6F8"
KPI_BG=["#E8E8E8","#F0F0F0","#F5F5F5","#FAFAFA"]
TOTAL=6; CO="PurpleHat Demo, LLC"
OPEN,MINC,NW=o.OPEN,o.MINC,o.NW
cl,op,net,SCN=o.cl,o.op,o.net,o.SCN
wk_lab=o.wk_lab; W=o.W; col=o.col; REC=o.REC; PAY=o.PAY
esc=lambda s: html.escape(str(s))
def n0(v,dash=False):
    if v is None: return ""
    v=round(v)
    if v==0 and dash: return "–"
    return f"({abs(v):,})" if v<0 else f"{v:,}"

CSS=f"""
@page {{ size: 297mm 210mm; margin:0; }}
*{{box-sizing:border-box}} html,body{{margin:0;padding:0}}
body{{font-family:'Barlow',sans-serif;color:{NAVY};font-size:9pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.page{{position:relative;overflow:hidden;width:297mm;height:209.6mm;padding:11mm 14mm 0 14mm;page-break-after:always;break-after:page;background:#fff}}
.page:last-child{{page-break-after:auto;break-after:auto}}
.cond{{font-family:'Barlow Condensed',sans-serif;font-weight:700}}
/* cover header (page 1) */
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
/* compact header */
.chdr{{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid {RULE};padding-bottom:2.6mm;margin-bottom:4.4mm}}
.chdr .l{{display:flex;align-items:center;gap:2.4mm;font-family:'Barlow Condensed';font-weight:700;font-size:11pt;color:{NAVY}}}
.chdr img{{height:7.6mm;width:auto}}
.chdr .r{{font-size:8.2pt;color:{TXT}}}
h2.sec{{margin:0;font-family:'Barlow Condensed';font-weight:700;font-size:14.5pt;color:{NAVY};line-height:1.1}}
.secsub{{font-size:7.8pt;color:{TXT};margin:1.1mm 0 3mm 0}}
h3.st{{margin:0 0 .8mm 0;font-family:'Barlow Condensed';font-weight:700;font-size:12pt;color:{NAVY}}}
.stsub{{font-size:7.4pt;color:{TXT};margin:0 0 2mm 0}}
/* footer */
.foot{{position:absolute;left:14mm;right:14mm;bottom:6.5mm;border-top:1px solid {RULE};padding-top:2mm;display:flex;justify-content:space-between;font-size:7pt;color:{TXT}}}
.foot b{{font-weight:600;color:{NAVY}}} .foot .dot{{color:{MUTED};margin:0 1.4mm}}
.fnote{{position:absolute;left:14mm;right:14mm;bottom:13.5mm;font-size:7pt;color:{MUTED}}}
/* KPI cards */
.kpis{{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin:0 0 3.6mm 0}}
.kpi{{padding:2.3mm 4mm 2.2mm 4mm}}
.kpi .l{{font-size:6.6pt;font-weight:500;letter-spacing:.09em;text-transform:uppercase;color:{TXT}}}
.kpi .v{{font-family:'Barlow Condensed';font-weight:700;font-size:19pt;line-height:1.15;color:{NAVY}}}
.kpi .s{{font-size:7pt;color:{TXT}}}
/* tables */
table.t{{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;color:{NAVY}}}
table.t th{{font-weight:600;font-size:6.5pt;letter-spacing:.015em;text-transform:uppercase;color:{NAVY};text-align:right;padding:0 1.8mm 0 1.2mm;white-space:nowrap;vertical-align:bottom;line-height:1.35}}
table.t th .u{{display:block;font-weight:400;font-size:6.3pt;color:{MUTED};text-transform:none;letter-spacing:0}}
table.t th:first-child{{text-align:left}}
table.t thead tr:last-child th{{border-bottom:1.3px solid {RULE};padding-bottom:1.3mm}}
table.t td{{padding:0 1.8mm;height:var(--rh,5.2mm);text-align:right;border-bottom:1px solid {HAIR};white-space:nowrap;font-weight:400}}
table.t td:first-child{{text-align:left;padding-left:2.2mm}}
table.t td.ind{{padding-left:6mm}}
table.t tr.sec td{{font-family:'Barlow Condensed';font-weight:700;font-size:7.6pt;color:{NAVY};text-align:left}}
table.t tr.sub td{{background:{SKY};font-family:'Barlow Condensed';font-weight:700;color:{NAVY};border-top:1.2px solid {NAVY};border-bottom:1px solid {SKY}}}
table.t tr.tot td{{background:{SKY};font-family:'Barlow Condensed';font-weight:700;color:{NAVY};border-top:1.2px solid {NAVY};border-bottom:1.2px solid {NAVY}}}
table.t tr.memo td{{color:{TXT}}}
table.t td.neg,table.t tr.memo td.neg{{color:{RED}}}
table.t td.pos{{color:{GREEN}}}
table.t td.b{{font-weight:600}}
.dot2{{display:inline-block;width:2.4mm;height:2.4mm;border-radius:50%;vertical-align:middle}}
.dot2.red{{background:{RED}}} .dot2.amber{{background:{AMBER}}} .dot2.green{{background:{GREEN}}}
.ok{{color:{GREEN};font-weight:600}} .flag{{color:{AMBER};font-weight:600}}
.note{{font-size:8pt;line-height:1.5;color:{TXT};border-left:2px solid {NAVY};background:{ROWALT};padding:2.2mm 3.6mm}}
.grid2{{display:grid;grid-template-columns:1fr 1fr;gap:8mm}}
"""

def foot(n,left_note=None):
    fn=f'<div class="fnote">{esc(left_note)}</div>' if left_note else ""
    return fn+f'<div class="foot"><span><b>Purple Hat</b><span class="dot">·</span>{CO}</span><span>{n} / {TOTAL}</span></div>'
def cover(right_top="Cash flow forecast"):
    return (f'<div class="cover"><div class="brand"><img src="file:///workspace/pdf-mockups/src/logo_ph.png"><div><div class="wm">Purple Hat</div><div class="th">Thinking Hat</div></div></div>'
            f'<div class="rt"><b>{right_top}</b><div>Generated 28 Nov 2026 · USD</div></div></div>'
            f'<div class="ttl">{CO}</div><div class="per">13-week direct forecast · 4 Jan – 29 Mar 2027 · base case</div><div class="rulebar"></div>')
def chdr(right):
    return (f'<div class="chdr"><div class="l"><img src="file:///workspace/pdf-mockups/src/logo_ph.png">{CO}</div><div class="r">{esc(right)}</div></div>')
def page(inner): return f'<section class="page">{inner}</section>'
def secT(t,sub): return f'<h2 class="sec">{esc(t)}</h2><div class="secsub">{sub}</div>'

# ---------------- chart (same styles as before: navy bars, red below-minimum, dashed red minimum, line scenarios)
def ticks(lo,hi,n=5):
    raw=max(hi-lo,1)/n; mag=10**math.floor(math.log10(raw))
    step=min(m*mag for m in (1,2,2.5,5,10) if m*mag>=raw)
    v=math.floor(lo/step)*step; out=[]
    while v<=hi+step*.01: out.append(v); v+=step
    return out
def chart(labels,series,minimum=None,w=900,h=190,bars=None,value_labels=False,y_pad=.08):
    ml,mr,mt,mb=46,56,10,24
    allv=[v for s in series for v in s[2]]+(bars or [])+([minimum] if minimum is not None else [])
    lo,hi=(min(allv+[0]) if bars else min(allv)),max(allv)
    pad=(hi-lo)*y_pad; lo=min(lo,0) if bars else lo-pad; hi+=pad
    tk=ticks(lo,hi); lo,hi=min(tk[0],lo),max(tk[-1],hi)
    iw,ih=w-ml-mr,h-mt-mb
    X=lambda i: ml+(i+.5)*iw/len(labels); Y=lambda v: mt+(hi-v)*ih/(hi-lo)
    s=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="100%" style="font-family:Barlow,sans-serif">']
    for t in tk:
        s.append(f'<line x1="{ml}" x2="{w-mr}" y1="{Y(t):.1f}" y2="{Y(t):.1f}" stroke="{HAIR}" stroke-width=".8"/>')
        s.append(f'<text x="{ml-5}" y="{Y(t)+2.5:.1f}" font-size="7" fill="{TXT}" text-anchor="end">{n0(t)}</text>')
    if bars:
        bw=iw/len(labels)*.58
        for i,v in enumerate(bars):
            c=RED if (minimum is not None and v<minimum) else NAVY
            y0,y1=Y(max(v,0)),Y(min(v,0))
            s.append(f'<rect x="{X(i)-bw/2:.1f}" y="{y0:.1f}" width="{bw:.1f}" height="{max(y1-y0,.5):.1f}" fill="{c}" rx="1"/>')
            if value_labels: s.append(f'<text x="{X(i):.1f}" y="{y0-2.6:.1f}" font-size="6.8" fill="{NAVY}" text-anchor="middle" font-weight="500">{n0(v)}</text>')
    if minimum is not None:
        s.append(f'<line x1="{ml}" x2="{w-mr}" y1="{Y(minimum):.1f}" y2="{Y(minimum):.1f}" stroke="{RED}" stroke-width="1.1" stroke-dasharray="4 3"/>')
        s.append(f'<text x="{w-mr+5}" y="{Y(minimum)-1:.1f}" font-size="7" fill="{RED}" font-weight="600">Minimum cash</text><text x="{w-mr+5}" y="{Y(minimum)+7.5:.1f}" font-size="7" fill="{RED}" font-weight="600">{n0(minimum)}</text>')
    for name,c,vals,dash in series:
        pts=" ".join(f"{X(i):.1f},{Y(v):.1f}" for i,v in enumerate(vals))
        s.append(f'<polyline points="{pts}" fill="none" stroke="{c}" stroke-width="1.8" stroke-linejoin="round"/>')
        for i,v in enumerate(vals): s.append(f'<circle cx="{X(i):.1f}" cy="{Y(v):.1f}" r="1.9" fill="{c}"/>')
    for i,l in enumerate(labels): s.append(f'<text x="{X(i):.1f}" y="{h-9}" font-size="7" fill="{TXT}" text-anchor="middle">{esc(l)}</text>')
    s.append(f'<line x1="{ml}" x2="{w-mr}" y1="{Y(0):.1f}" y2="{Y(0):.1f}" stroke="{RULE}" stroke-width="1"/>' if lo<0 or bars else '')
    s.append('</svg>'); return "".join(s)
def legend(items):
    return '<div style="font-size:7.4pt;color:%s;margin:0 0 1mm 0">'%TXT+"".join(
        f'<span style="display:inline-block;width:5mm;border-top:{"1.6px dashed" if d else "2px solid"} {c};vertical-align:middle;margin-right:1.2mm"></span>{esc(n)}&nbsp;&nbsp;&nbsp;&nbsp;' for n,c,d in items)+'</div>'

def head(first="Account",last="Total",labels=None):
    cells="".join(f'<th>Wk {i+1}<span class="u">{wk_lab[i]}</span></th>' for i in range(NW))
    lst=f'<th>{last}<span class="u">$</span></th>' if last else ""
    return f'<thead><tr><th style="width:19%">{first}</th>{cells}{lst}</tr></thead>'
def row(label,vals,cls="",ind=False,total=None,neg_red=False,dash=True):
    cells="".join(f'<td class="{"neg" if neg_red and v<0 else ""}">{n0(v,dash)}</td>' for v in vals)
    tc=f'<td class="b {"neg" if neg_red and total<0 else ""}">{n0(total,dash)}</td>' if total is not None else ""
    return f'<tr class="{cls}"><td class="{"ind" if ind else ""}">{label}</td>{cells}{tc}</tr>'
def secrow(l,span): return f'<tr class="sec"><td colspan="{span}">{l}</td></tr>'

# ---------------- page 1
def p1():
    lo=min(cl); lw=cl.index(lo)
    k=[("Opening bank",f"${n0(OPEN)}","31 Dec 2026",NAVY),("Closing bank, week 13",f"${n0(cl[-1])}",f"w/c {wk_lab[-1]} · net {n0(sum(net))}",NAVY),
       ("Lowest closing bank",f"${n0(lo)}",f"Week {lw+1} (w/c {wk_lab[lw]}) · base case",NAVY),("Lowest headroom",f"${n0(lo-MINC)}",f"above the ${n0(MINC)} minimum cash",GREEN)]
    kp='<div class="kpis">'+"".join(f'<div class="kpi" style="background:{KPI_BG[i]}"><div class="l">{a}</div><div class="v" style="color:{d}">{b}</div><div class="s">{c}</div></div>' for i,(a,b,c,d) in enumerate(k))+'</div>'
    t=['<table class="t" style="font-size:7pt;--rh:4.3mm">'+head()+'<tbody>',secrow("Receipts",15)]
    for x in REC: t.append(row(W[x]["label"],col(x),ind=True,total=sum(col(x))))
    t.append(row("Total receipts",o.tot_rec,"sub",total=sum(o.tot_rec)))
    t.append(secrow("Payments",15))
    for x in PAY: t.append(row(W[x]["label"],col(x),ind=True,total=sum(col(x))))
    t.append(row("Total payments",o.tot_pay,"sub",total=sum(o.tot_pay)))
    t.append(row("Net cash flow",net,"sub",total=sum(net),neg_red=True,dash=False))
    t.append(row("Opening bank",op,total=op[0],dash=False))
    t.append(row("Closing bank",cl,"tot",total=cl[-1],dash=False))
    t.append(row("Headroom vs $50,000 minimum",o.head,"memo",total=o.head[-1],neg_red=True,dash=False))
    t.append('</tbody></table>')
    return page(cover()+kp+'<h2 class="sec">13-week direct cash forecast</h2><div class="secsub">'+CO+' · Weeks start on the Monday shown · USD · payments shown as positive amounts</div>'+"".join(t)
                +foot(1,"13-week direct cash forecast · opens 31 Dec 2026 · version base"))

# ---------------- page 2
def p2():
    ch=chart([f"Wk {i+1} · {wk_lab[i]}" for i in range(NW)],[],minimum=MINC,w=900,h=270,bars=cl,value_labels=True)
    lo=min(cl); lw=cl.index(lo); s10=col("summit")[9]
    tb=('<table class="t" style="font-size:7.2pt">'+head("Account","")+'<tbody>'+row("Closing bank",cl,"tot",dash=False)+row("Headroom vs $50,000 minimum",o.head,"sub",neg_red=True,dash=False)+'</tbody></table>')
    nt=(f'<div class="note" style="margin-top:4mm">Closing bank stays above the ${n0(MINC)} minimum in the base case. The tightest week is week {lw+1} (w/c {wk_lab[lw]} 2027), with ${n0(lo)} in the bank. '
        f'Week 10 includes the Summit Supplies balance of ${n0(s10)}. Bars are closing bank. The dashed line is the minimum. A bar is red when closing bank is below the minimum.</div>')
    return page(chdr("13-week forecast · base case")+secT("Closing bank by week",CO+" · 13-week closing cash and headroom vs minimum · base case · USD")+ch+'<div style="height:3mm"></div>'+tb+nt+foot(2,"Minimum cash $50,000 · base case"))

# ---------------- page 3
def p3():
    nm={"base":("Base",NAVY),"downside":("Downside",AMBER),"upside":("Upside",GREEN)}
    ch=chart(wk_lab,[(nm[s][0],nm[s][1],SCN[s][2],None) for s in SCN],minimum=MINC,w=900,h=170)
    lg=legend([(nm[s][0],nm[s][1],False) for s in SCN]+[("Minimum cash",RED,True)])
    t=['<table class="t" style="font-size:7.2pt;--rh:4.5mm">'+head("Account","Low point")+'<tbody>']
    for s in SCN: t.append(row(nm[s][0],SCN[s][2],"tot" if s=="base" else "",total=min(SCN[s][2]),dash=False))
    t.append(secrow("Headroom vs $50,000 minimum",15))
    for s in SCN:
        h_=[c-MINC for c in SCN[s][2]]; t.append(row(nm[s][0],h_,ind=True,total=min(h_),neg_red=True,dash=False))
    t.append('</tbody></table>')
    fac={"base":(1.0,1.0),"downside":(.9,1.1),"upside":(1.05,1.0)}
    sm=['<table class="t" style="font-size:7.4pt;--rh:4.8mm"><thead><tr><th>Scenario</th><th>Card sales factor</th><th>Restock factor</th><th>Low point<span class="u">$</span></th><th>Week of low point</th><th>Lowest headroom<span class="u">$</span></th><th>Weeks below minimum</th><th>Closing, week 13<span class="u">$</span></th></tr></thead><tbody>']
    for s in SCN:
        c_=SCN[s][2]; lo=min(c_); lw=c_.index(lo); bl=sum(1 for v in c_ if v<MINC)
        sm.append(f'<tr><td class="b">{nm[s][0]}</td><td>{fac[s][0]:.2f}</td><td>{fac[s][1]:.2f}</td><td>{n0(lo)}</td><td>Wk {lw+1} · {wk_lab[lw]}</td><td class="{"neg" if lo<MINC else "pos"}">{n0(lo-MINC)}</td><td class="{"neg" if bl else ""}">{bl or "None"}</td><td>{n0(c_[-1])}</td></tr>')
    sm.append('</tbody></table>')
    return page(chdr("13-week scenarios · base, downside and upside")+secT("Closing bank by scenario",CO+" · 13-week scenarios · base, downside and upside · USD")+lg+ch+'<div style="height:2.5mm"></div>'+"".join(t)+'<div style="height:4mm"></div>'+"".join(sm)
                +foot(3,"Downside and upside use the scenario card-sales and restock factors"))

# ---------------- page 4
MN=o.MN; BR=o.BR; mnet,mop,mcl=o.mnet,o.mop,o.mcl
def p4():
    t=['<table class="t" style="font-size:7.2pt;--rh:3.9mm"><thead><tr><th style="width:23%">Account</th>'+"".join(f'<th>{m} 27<span class="u">$</span></th>' for m in MN)+'<th>FY 2027<span class="u">$</span></th></tr></thead><tbody>']
    def r(k,l,neg=False): v=BR[k]["vals"]; t.append(row(l,v,ind=True,total=sum(v),neg_red=neg))
    t.append(secrow("Operating result",14)); r("netRevenue","Net revenue"); r("netIncome","Net income",True)
    t.append(secrow("Working capital, investing and financing",14))
    r("changeReceivables","(Increase) / decrease in receivables"); r("changeInventory","(Increase) / decrease in inventory"); r("changePayables","Increase / (decrease) in payables"); r("capex","Capital expenditure"); r("drawings","Member drawings")
    t.append(row("Net cash flow",mnet,"sub",total=sum(mnet),neg_red=True,dash=False))
    t.append(row("Opening bank",mop,total=mop[0],dash=False))
    t.append(row("Closing bank",mcl,"tot",total=mcl[-1],dash=False))
    mh=[c-MINC for c in mcl]; t.append(row("Headroom vs $50,000 minimum",mh,"memo",total=mh[-1],neg_red=True,dash=False)); t.append('</tbody></table>')
    ch=chart([m+" 27" for m in MN],[],minimum=MINC,w=900,h=150,bars=mcl,value_labels=True)
    lo=min(mcl); lm=MN[mcl.index(lo)]
    nt=(f'<div class="note" style="margin-top:1.5mm;padding:1.6mm 3.6mm">Closing bank is below the ${n0(MINC)} minimum in Aug–Oct 2027. The low point is ${n0(lo)} in {lm}. December closes at ${n0(mcl[-1])}. '
        f'March includes an inventory movement of $18,000, and April includes Website rebuild $6,000 in Apr 2027.</div>')
    return page(chdr("FY2027 monthly forecast · budget fy2027-v1")+secT("FY2027 monthly cash forecast",CO+f" · Opens with the 31 Dec 2026 bank balance of ${n0(OPEN)} · USD")+"".join(t)
                +'<h3 class="st" style="margin-top:3mm">Closing bank by month</h3>'+ch+nt+foot(4,"FY2027 monthly indirect cash forecast · budget version fy2027-v1"))

# ---------------- page 5
def p5():
    r=['<table class="t" style="font-size:7.6pt;--rh:5mm"><tbody>']
    for lab,tone,det in o.RISKS:
        r.append(f'<tr><td style="width:6mm;padding:1.8mm 0 1.8mm 2.2mm;vertical-align:top"><span class="dot2 {tone}"></span></td><td style="text-align:left;white-space:normal;padding:1.4mm 2mm 1.4mm 1mm"><b style="font-family:\'Barlow Condensed\';font-size:9pt">{esc(lab)}</b><br><span style="color:{TXT}">{esc(det)}</span></td></tr>')
    r.append('</tbody></table>')
    names=["Opening bank vs 31 Dec 2026 cash","Opening bank vs Dec 2026 closing cash","Opening receivables","Opening payables","Jul 2026 cash","Dec 2026 cash","13-week opening + net = closing","Monthly opening + net = closing","FY net cash flow = Dec closing less Jan opening","Monthly December closing","Monthly low point","October components vs net cash flow"]
    c=['<table class="t" style="font-size:7.4pt;--rh:5.4mm"><thead><tr><th>Check</th><th>Report<span class="u">$</span></th><th>Expected<span class="u">$</span></th><th>Diff.<span class="u">$</span></th><th>Status</th></tr></thead><tbody>']
    for nme,(_,rep,exp,dif,note) in zip(names,o.CK):
        st='<span class="flag">Flagged</span>' if note=="flag" else '<span class="ok">OK</span>'
        c.append(f'<tr><td>{esc(nme)}</td><td>{n0(rep)}</td><td>{n0(exp)}</td><td>{n0(dif)}</td><td>{st}</td></tr>')
    c.append('</tbody></table>')
    m3=[mcl[i] for i in range(3)]; w3=[cl[3],cl[7],cl[12]]
    tt=('<table class="t" style="font-size:7.4pt;--rh:5.4mm"><thead><tr><th>Month end</th><th>Jan 27<span class="u">$</span></th><th>Feb 27<span class="u">$</span></th><th>Mar 27<span class="u">$</span></th></tr></thead><tbody>'
        f'<tr><td>Monthly forecast closing</td>{"".join(f"<td>{n0(v)}</td>" for v in m3)}</tr><tr><td>13-week forecast, month end</td>{"".join(f"<td>{n0(v)}</td>" for v in w3)}</tr>'
        f'<tr class="sub"><td>Difference (timing)</td>{"".join(f"<td>{n0(a-b)}</td>" for a,b in zip(m3,w3))}</tr></tbody></table>')
    return page(chdr("Key risks and tie-out")+'<div class="grid2" style="grid-template-columns:1fr 1.15fr;gap:9mm"><div>'
        +secT("Key risks and opportunities",CO+" · From the 13-week forecast")+"".join(r)+'<h3 class="st" style="margin-top:6mm">Monthly vs 13-week tie-out</h3><div class="stsub">Closing bank</div>'+tt
        +'</div><div>'+secT("Tie-out checks",CO+" · Agreed to the opening balances and rollforwards")+"".join(c)+'</div></div>'
        +foot(5,"Tie-out against the opening balances and the rollforwards · the October $1 is flagged, not adjusted"))

# ---------------- page 6
def p6():
    WS=o.WS
    a13=[WS.cell(r,4).value for r in range(212,222)]
    li="".join(f'<li style="margin-bottom:1.5mm">{esc(x)}</li>' for x in a13)
    ass=[("Gross margin","34.6%"),("Marketing % of revenue","10%"),("Receivables % of month revenue","14.4%"),("Payables % of month revenue","9.7%"),("Capital expenditure","Website rebuild $6,000 in Apr 2027"),("Drawings, monthly","$1,500")]
    sc=('<table class="t" style="font-size:7.6pt;--rh:5.2mm"><thead><tr><th>Scenario</th><th>Card sales factor</th><th>Restock factor</th></tr></thead><tbody>'
        '<tr><td>Base</td><td>1.00</td><td>1.00</td></tr><tr><td>Downside</td><td>0.90</td><td>1.10</td></tr><tr><td>Upside</td><td>1.05</td><td>1.00</td></tr></tbody></table>')
    mt=('<table class="t" style="font-size:7.6pt;--rh:5.2mm"><thead><tr><th>Assumption</th><th>Value</th></tr></thead><tbody>'+"".join(f'<tr><td>{a}</td><td>{b}</td></tr>' for a,b in ass)+'</tbody></table>')
    src=(f'<div class="note" style="margin-top:4mm;font-size:7.6pt">The opening bank of ${n0(OPEN)} at 31 Dec 2026, July to December 2026 closing cash, and the December receivable and payable ageing by name come from the master workbook.</div>')
    return page(chdr("Basis of preparation")+'<div class="grid2" style="grid-template-columns:1.5fr 1fr;gap:10mm"><div>'+secT("13-week timing assumptions",CO+" · Base case")
        +f'<ol style="font-size:8.2pt;line-height:1.45;padding-left:5mm;margin:0;color:{NAVY}">{li}</ol></div><div>'
        +'<h3 class="st">Scenario factors</h3><div style="height:1.5mm"></div>'+sc+'<h3 class="st" style="margin-top:6mm">Monthly forecast assumptions</h3><div class="stsub">Budget fy2027-v1</div>'+mt+src+'</div></div>'
        +foot(6,"Basis of preparation · 13-week forecast (base) and FY2027 monthly forecast (fy2027-v1)"))

if __name__=="__main__":
    open("/workspace/pdf-mockups/src/Cashflow_report_v2.html","w").write(f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{"".join([p1(),p2(),p3(),p4(),p5(),p6()])}</body></html>')
    print("built")
