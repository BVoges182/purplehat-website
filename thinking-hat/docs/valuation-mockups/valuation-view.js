(function () {
  const pack = window.VALUATION;
  const page = document.body.dataset.page || "summary";

  function money(value) {
    const n = Math.round(Number(value));
    const body = "$" + Math.abs(n).toLocaleString("en-US");
    return n < 0 ? "(" + body + ")" : body;
  }

  function shell(title, current) {
    const tabs = [
      ["Dashboard", ""],
      ["Management Reports", ""],
      ["Financial Statements", ""],
      ["Budgets", ""],
      ["Cash Forecast", ""],
      ["Key Ratios", ""],
      ["Valuations", "index.html"],
      ["Billing", ""],
      ["Request Build", ""],
      ["Business", ""]
    ];
    const tabHtml = tabs.map(function (tab) {
      if (tab[0] === "Valuations") {
        return '<a class="on" href="' + tab[1] + '">Valuations</a>';
      }
      return "<span>" + tab[0] + "</span>";
    }).join("");
    const links = [
      ["summary", "Summary", "mockup-summary.html"],
      ["cash", "Free cash flow", "mockup-cash-flow.html"],
      ["multiples", "Earnings multiples", "mockup-multiples.html"]
    ];
    const chooser = links.map(function (link) {
      const currentAttr = link[0] === current ? ' aria-current="page"' : "";
      return '<a href="' + link[2] + '"' + currentAttr + ">" + link[1] + "</a>";
    }).join("");
    return (
      '<header class="appbar"><p class="brand">Thinking Hat</p><nav class="tabs">' + tabHtml + "</nav></header>" +
      '<main class="wrap"><div class="top"><div><p class="eyebrow">Thinking Hat · Valuations</p><h1>' + title + "</h1></div>" +
      '<p class="period">' + pack.entity + "<br>" + pack.period + "</p></div>" +
      '<nav class="chooser">' + chooser + "</nav>" +
      '<p class="banner">Mockup only. The figures are what the Valuations tab formulas produce from the FY2026 statements. This page is not wired into the app.</p>'
    );
  }

  function table(headers, rows) {
    const head = "<tr>" + headers.map(function (header) { return "<th>" + header + "</th>"; }).join("") + "</tr>";
    const body = rows.map(function (row) {
      const cls = row.emphasis ? ' class="emphasis"' : "";
      const cells = row.cells.map(function (cell, index) {
        const source = index === row.cells.length - 1 && row.source ? ' class="source"' : "";
        return "<td" + source + ">" + cell + "</td>";
      }).join("");
      return "<tr" + cls + ">" + cells + "</tr>";
    }).join("");
    return '<div class="table-scroll"><table class="kpis"><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div>";
  }

  function field() {
    const max = pack.rangeHigh;
    const mark = (pack.suggested / max) * 100;
    const scale = '<div class="field-scale"><div></div><span><em>$0</em><em>' + money(max) + "</em></span><div></div></div>";
    const rows = pack.methods.map(function (method) {
      const left = (method.low / max) * 100;
      const width = ((method.high - method.low) / max) * 100;
      return (
        '<div class="field-row"><div class="field-name">' + method.name + "</div>" +
        '<div class="track"><i class="mark" style="left:' + mark.toFixed(2) + '%"></i>' +
        '<span class="bar" style="left:' + left.toFixed(2) + "%;width:" + width.toFixed(2) + '%"></span></div>' +
        '<div class="field-nums">' + money(method.low) + " - " + money(method.high) + "</div></div>"
      );
    }).join("");
    return '<div class="field">' + scale + rows +
      '<p class="field-note">Each bar runs from that method\'s low value to its high value. The orange line is the suggested operating value, ' + money(pack.suggested) + ".</p></div>";
  }

  function summary() {
    return shell("Valuations", "summary") +
      '<section class="section"><header class="band"><h2>Suggested value</h2><span>FY2026</span></header><div class="sheet">' +
      '<p class="lede">A small owner-run online shop. The suggested price is the middle of the base cases.</p>' +
      '<div class="split"><aside class="snapshot"><p class="kicker">Valuation snapshot</p>' +
      '<p class="label">Suggested operating value</p><p class="figure">' + money(pack.suggested) + "</p>" +
      '<p class="sub">Middle of the base DCF, 4x profit, 4x EBITDA and 3.3x SDE</p><dl>' +
      "<div><dt>Full range</dt><dd>" + money(pack.rangeLow) + " - " + money(pack.rangeHigh) + "</dd></div>" +
      "<div><dt>Spare cash</dt><dd>" + money(pack.spare) + "</dd></div>" +
      "<div><dt>Equity value</dt><dd>" + money(pack.equity) + "</dd></div>" +
      "<div><dt>SDE</dt><dd>" + money(pack.sde) + "</dd></div></dl></aside>" +
      '<div class="things">' +
      '<div class="thing"><b>1</b><div><strong>About ' + money(pack.suggested) + " for the business</strong>" +
      "<p>That is the middle of four base cases: the discounted cash flow, 4x this year's profit, 4x EBITDA, and 3.3x seller's discretionary earnings.</p></div></div>" +
      '<div class="thing"><b>2</b><div><strong>The full set runs from ' + money(pack.rangeLow) + " to " + money(pack.rangeHigh) + "</strong>" +
      "<p>The low end is a 25% discount with no growth. The high end is 5x EBITDA. The earnings methods cluster above the cash-flow result.</p></div></div>" +
      '<div class="thing"><b>3</b><div><strong>Equity value is ' + money(pack.equity) + "</strong>" +
      "<p>Cash on hand is " + money(pack.cash) + ". Three months of operating expenses is " + money(pack.buffer) + ", so spare cash of " + money(pack.spare) + " is added after the operating value. There is no debt.</p></div></div>" +
      "</div></div>" +
      '<h3 class="block-title">Football field</h3>' + field() +
      '<h3 class="block-title">Every method</h3>' +
      table(["Method", "Low", "Base", "High"], pack.methods.map(function (method, index) {
        const primary = method.name === "SDE, 2.0x-4.0x" || method.name === "DCF, free cash flow";
        return {
          emphasis: primary,
          cells: [method.name, money(method.low), money(method.base), money(method.high)]
        };
      })) +
      '<div class="analysis"><h3>Why this price</h3>' +
      "<p>Buyers of owner-run online shops usually pay a multiple of seller's discretionary earnings. Published sales sit around 2.0x to 4.0x, and website and ecommerce deals average about 3.3x. Four times this year's profit of " + money(pack.ni) + " lands in that same area, at " + money(76280) + ".</p>" +
      "<p>Free cash flow is " + money(pack.fcf) + " because operating cash flow of " + money(pack.ocf) + " paid " + money(pack.capex) + " for equipment. Profit was " + money(pack.ni) + ". About " + money(pack.wc) + " of the gap is working capital, mostly inventory. The discounted cash flow grows that lower cash figure, so it sits under the multiples.</p>" +
      "<p>The equipment payment is a single June line. Maintenance capex is depreciation of " + money(pack.depreciation) + ". Growth capex is " + money(pack.growthCapex) + ". Net equipment stayed at " + money(pack.netPpe) + ", so the owner-earnings cash flow matches free cash flow and the two discounted cash flows match.</p>" +
      "</div></div></section>" +
      '<p class="foot">Open the other two mockups for the cash-flow build and the multiples. Run the Apps Script to put the same model on the master workbook.</p></main>';
  }

  function cash() {
    const scenarioRows = [
      { cells: ["Discount rate", "25%", "20%", "15%", "Input"] },
      { cells: ["Near-term growth", "0%", "3%", "8%", "Input"] },
      { cells: ["Terminal growth", "0%", "2%", "3%", "Input"] },
      { emphasis: true, cells: ["DCF, free cash flow", money(pack.dcf.low), money(pack.dcf.base), money(pack.dcf.high), "Calc"] },
      { emphasis: true, cells: ["DCF, owner earnings", money(pack.dcf.low), money(pack.dcf.base), money(pack.dcf.high), "Calc"] }
    ];
    return shell("Free cash flow", "cash") +
      '<section class="section"><header class="band"><h2>Maintenance and growth</h2><span>FY2026</span></header><div class="sheet">' +
      '<p class="lede">Maintenance capex is the spend that keeps current sales. Growth capex is the spend that expands capacity. Drake Gens forwarded the Secret CFO note on this split on 8 Dec 2026.</p>' +
      table(["Line", "Amount", "Source"], [
        { cells: ["Cash paid for equipment", money(pack.capex), "CF"] },
        { cells: ["Depreciation", money(pack.depreciation), "P&L"] },
        { emphasis: true, cells: ["Maintenance capex", money(pack.maintenance), "Calc"] },
        { cells: ["Growth capex", money(pack.growthCapex), "Calc"] },
        { emphasis: true, cells: ["Maintenance plus growth", money(pack.capex), "Calc"] },
        { cells: ["Increase in gross equipment", money(pack.capex), "BS"] },
        { cells: ["Property and equipment, net", money(pack.netPpe), "BS"] }
      ].map(function (row) { return row; })) +
      '<div class="analysis"><h3>The assumption</h3>' +
      "<p>The cash-flow statement has one line, Payment for property, plant and equipment, paid in June. It is not split between replacement and expansion. Depreciation of " + money(pack.depreciation) + " is the maintenance proxy. Growth capex is the cash payment minus that proxy, which is zero.</p>" +
      "<p>Gross website and warehouse equipment rose by " + money(pack.capex) + ", and accumulated depreciation rose by the same amount. Net equipment stayed at " + money(pack.netPpe) + ".</p>" +
      "</div></div></section>" +
      '<section class="section"><header class="band"><h2>Cash flow and the three scenarios</h2><span>5-year DCF</span></header><div class="sheet">' +
      table(["Line", "Amount", "Source"], [
        { cells: ["Operating cash flow", money(pack.ocf), "CF"] },
        { cells: ["Cash paid for equipment", money(pack.capex), "CF"] },
        { emphasis: true, cells: ["Free cash flow", money(pack.fcf), "Calc"] },
        { cells: ["Maintenance capex", money(pack.maintenance), "Calc"] },
        { emphasis: true, cells: ["Owner-earnings cash flow", money(pack.ownerFcf), "Calc"] },
        { cells: ["Working capital invested", money(pack.wc), "Calc"] }
      ]) +
      '<h3 class="block-title">Low value, base, and high value</h3>' +
      '<p class="lede">Low value pairs the higher discount rate with no growth. High value pairs the lower discount rate with faster growth. The base rate is the January 2026 Treasury yield, plus Damodaran\'s implied equity premium, plus 11.6 points for size, the owner, and a private sale.</p>' +
      table(["", "Low value", "Base", "High value", "Source"], scenarioRows) +
      '<div class="analysis"><h3>How to read the gap</h3>' +
      "<p>Both discounted cash flows start from " + money(pack.fcf) + " and use the same rates, so they match. A buyer who expects the inventory build to ease would lean toward the earnings multiples on the next mockup.</p>" +
      "</div></div></section></main>";
  }

  function multiples() {
    const stated = [
      { cells: ["Net income", money(pack.ni), money(57210), money(76280), money(95350), "P&L"] },
      { cells: ["EBIT", money(pack.ebit), money(57210), money(76280), money(95350), "P&L"] },
      { emphasis: true, cells: ["EBITDA", money(pack.ebitda), money(75210), money(100280), money(125350), "Calc"] },
      { emphasis: true, cells: ["SDE", money(pack.sde), money(75210), money(100280), money(125350), "Calc"] }
    ];
    const research = [
      { cells: ["Net income", money(pack.ni), money(38140), money(62931), money(76280), "P&L"] },
      { cells: ["EBIT", money(pack.ebit), money(38140), money(62931), money(76280), "P&L"] },
      { cells: ["EBITDA", money(pack.ebitda), money(50140), money(82731), money(100280), "Calc"] },
      { emphasis: true, cells: ["SDE", money(pack.sde), money(50140), money(82731), money(100280), "Calc"] }
    ];
    const sourceItems = pack.sources.map(function (source) {
      const link = source[2] ? ' <a href="' + source[2] + '">Source</a>' : "";
      return "<li><strong>" + source[0] + ".</strong> " + source[1] + link + "</li>";
    }).join("");
    return shell("Earnings multiples", "multiples") +
      '<section class="section"><header class="band"><h2>What is being multiplied</h2><span>FY2026</span></header><div class="sheet">' +
      '<p class="lede">Seller\'s discretionary earnings add depreciation, interest, tax and any owner wage that was expensed. Wages of ' + money(pack.wages) + " are not split, and drawings of " + money(pack.drawings) + " are distributions, so the owner add-back is zero.</p>" +
      table(["Line", "Amount", "Source"], [
        { cells: ["Net income", money(pack.ni), "P&L"] },
        { cells: ["Depreciation", money(pack.depreciation), "P&L"] },
        { cells: ["Interest", money(0), "P&L"] },
        { cells: ["Income tax", money(0), "P&L"] },
        { cells: ["Owner wage add-back", money(0), "Input"] },
        { emphasis: true, cells: ["SDE", money(pack.sde), "Calc"] },
        { cells: ["EBIT", money(pack.ebit), "P&L"] },
        { emphasis: true, cells: ["EBITDA", money(pack.ebitda), "Calc"] }
      ]) +
      '<p class="lede">Interest and tax are zero, so SDE equals EBITDA on these books. EBIT equals net income.</p>' +
      "</div></section>" +
      '<section class="section"><header class="band"><h2>3x, 4x and 5x</h2><span>Stated set</span></header><div class="sheet">' +
      table(["Measure", "Earnings", "3x", "4x", "5x", "Source"], stated) +
      "</div></section>" +
      '<section class="section"><header class="band"><h2>Research range</h2><span>2.0x, 3.3x, 4.0x</span></header><div class="sheet">' +
      '<p class="lede">The owner-run ecommerce band is about 2.0x to 4.0x SDE. The 3.3x base is the website and ecommerce sales average. SDE is the row that fits this shop.</p>' +
      table(["Measure", "Earnings", "2.0x", "3.3x", "4.0x", "Source"], research) +
      '<div class="analysis"><h3>Sources</h3><ul class="sources">' + sourceItems + "</ul></div>" +
      "</div></section></main>";
  }

  const pages = { summary: summary, cash: cash, multiples: multiples };
  document.body.innerHTML = (pages[page] || summary)();
})();
