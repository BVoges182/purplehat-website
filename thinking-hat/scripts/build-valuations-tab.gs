/**
 * PurpleHat Demo, LLC - Valuations tab (phase 1 model).
 *
 * Builds a "Valuations" sheet in the master workbook, directly after the
 * KPI Summary tab (the live tab is named "KPI Sum"). Every dollar figure
 * is a formula aimed at P&L FY2026, BS FY2026 or CF FY2026. Prior-year
 * bridges use P&L FY2025 and BS FY2025 and are labelled as such. Rates,
 * multiples and the maintenance-capex switch are inputs.
 *
 * How to run
 * 1. Open the master workbook:
 *    https://docs.google.com/spreadsheets/d/1LDWL5Zil42pHPZ2W7rxD9x_JZePPYYFGDNOaOW3VCu0/edit
 * 2. Extensions, then Apps Script.
 * 3. Replace the contents of Code.gs with this file. Save.
 * 4. Reload the spreadsheet. Use the Valuations menu, then
 *    "Build Valuations tab". The first run asks for permission to edit
 *    this spreadsheet.
 * 5. If the menu is missing, select buildValuationsTab in the script
 *    editor and press Run.
 *
 * Running it again deletes the existing Valuations tab and rebuilds it.
 * Anything typed over an input is cleared on the next rebuild.
 *
 * Sources for the ranges (also written onto the tab)
 * - FE International, Ecommerce valuation multiples in 2026 (22 Sep 2026):
 *   owner-operated stores about 2.0x to 4.0x SDE. Established brands
 *   about 3.0x to 6.0x EBITDA.
 *   https://www.feinternational.com/blog/value-and-sell-an-e-commerce-business
 * - BizBuySell website and ecommerce sales, cited by Website Closers
 *   (26 Nov 2026) and Equidam (15 Nov 2026): about 3.3x SDE
 *   (published figures 3.28x to 3.43x).
 * - Eightx (11 Jun 2026): brands under $5m of revenue about 2.5x to 3.5x SDE.
 * - Acquire.com (28 Sep 2026): ecommerce about 2x to 4x profit.
 * - Damodaran, NYU Stern, January 2026: US 10-year Treasury 4.18% at
 *   1 Jan 2026, implied US equity risk premium 4.23% at the start of 2026.
 *   Listed US retail cost of capital is about 7.3% and is a reference only.
 * - Secret CFO, Maintainable free cash flow (10 Jan 2026), forwarded by
 *   Drake Gens on 8 Dec 2026. Maintenance capex keeps current capacity.
 *   Growth capex expands it. The books do not split the payment, so
 *   depreciation is the maintenance proxy.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Valuations")
    .addItem("Build Valuations tab", "buildValuationsTab")
    .addToUi();
}

function buildValuationsTab() {
  const ss = SpreadsheetApp.getActive();
  const existing = ss.getSheetByName("Valuations");
  if (existing) {
    if (ss.getSheets().length === 1) {
      throw new Error("Refusing to delete the only sheet in the workbook.");
    }
    ss.deleteSheet(existing);
  }

  const anchor = findAnchor_(ss);
  const sheet = anchor
    ? ss.insertSheet("Valuations", anchor.getIndex())
    : ss.insertSheet("Valuations");

  sheet.setTabColor("#1F3864");
  const extraCols = sheet.getMaxColumns() - 6;
  if (extraCols > 0) sheet.deleteColumns(7, extraCols);

  const model = buildModel_();
  const grid = model.rows.map(function (row) {
    return row.values.map(asFormula_);
  });
  sheet.getRange(1, 1, grid.length, 6).setFormulas(grid);
  formatSheet_(sheet, model.rows);

  const chartRows = model.chartEnd - model.chartStart + 1;
  const chart = sheet.newChart()
    .setChartType(Charts.ChartType.BAR)
    .addRange(sheet.getRange(model.chartStart, 1, chartRows, 3))
    .setNumHeaders(1)
    .setOption("title", "Football field - operating value, low to high")
    .setOption("legend", { position: "none" })
    .setOption("isStacked", true)
    .setOption("backgroundColor", "#ffffff")
    .setOption("hAxis", { format: "#,##0", title: "USD" })
    .setOption("series", {
      0: { color: "#ffffff", lineWidth: 0 },
      1: { color: "#1F3864" }
    })
    .setOption("width", 1100)
    .setOption("height", 420)
    .setPosition(model.chartSlot, 1, 0, 0)
    .build();
  sheet.insertChart(chart);

  const spare = sheet.getMaxRows() - (model.rows.length + 2);
  if (spare > 0) sheet.deleteRows(model.rows.length + 3, spare);

  ss.setActiveSheet(sheet);
  ss.toast("Valuations tab rebuilt after " + (anchor ? anchor.getName() : "the last tab") + ".");
}

function findAnchor_(ss) {
  const names = ["KPI Summary", "KPI Sum", "KPI"];
  for (let i = 0; i < names.length; i++) {
    const found = ss.getSheetByName(names[i]);
    if (found) return found;
  }
  return null;
}

function asFormula_(value) {
  if (value == null || value === "") return "";
  if (typeof value === "number" && isFinite(value)) return "=" + value;
  if (typeof value === "string" && value.charAt(0) === "=") return value;
  return '="' + String(value).replace(/"/g, '""') + '"';
}

function buildModel_() {
  const rows = [];
  const at = {};

  function col(n) {
    return "ABCDEF".charAt(n - 1);
  }
  function ref(row, c) {
    return col(c) + row;
  }
  function lock(row, c) {
    return "$" + col(c) + "$" + row;
  }
  function put(kind, values, extra) {
    const row = { kind: kind, values: values };
    if (extra) {
      Object.keys(extra).forEach(function (key) { row[key] = extra[key]; });
    }
    rows.push(row);
    return rows.length;
  }
  function section(title) {
    return put("section", [title, "", "", "", "", ""]);
  }
  function headers(list) {
    const values = list.slice();
    while (values.length < 6) values.push("");
    return put("header", values);
  }
  function blank() {
    return put("blank", ["", "", "", "", "", ""]);
  }
  function note(text) {
    return put("note", [text, "", "", "", "", ""]);
  }
  function moneyRow(label, b, c, d, source, text, kind) {
    return put(kind || "money", [label, b, c || "", d || "", source || "", text || ""], { format: "money" });
  }
  function scenarioFormulas(label, expr, source, text, kind) {
    return put(kind || "money", [
      label,
      expr(2),
      expr(3),
      expr(4),
      source || "Calc",
      text || ""
    ], { format: "money" });
  }

  function pl(line) {
    return "INDEX('P&L FY2026'!$A:$AZ,MATCH(\"" + line + "\",'P&L FY2026'!$A:$A,0),MATCH(\"Year to date\",'P&L FY2026'!$5:$5,0))";
  }
  function plPrior(line) {
    return "INDEX('P&L FY2025'!$A:$AZ,MATCH(\"" + line + "\",'P&L FY2025'!$A:$A,0),MATCH(\"Year to date\",'P&L FY2025'!$5:$5,0))";
  }
  function bs(line) {
    return "INDEX('BS FY2026'!$C:$C,MATCH(\"" + line + "\",'BS FY2026'!$B:$B,0))";
  }
  function bsPrior(line) {
    return "INDEX('BS FY2025'!$C:$C,MATCH(\"" + line + "\",'BS FY2025'!$B:$B,0))";
  }
  function cfSum(line) {
    return "SUM(INDEX('CF FY2026'!$B:$M,MATCH(\"" + line + "\",'CF FY2026'!$A:$A,0),0))";
  }

  put("section", ["PurpleHat Demo, LLC - Valuations", "", "", "", "", ""]);
  note("Phase 1 working paper. USD. FY2026. Dollar figures are formulas. Bordered cells are inputs.");
  note("Low value uses the higher discount rate and the lower growth rate. High value does the opposite.");
  blank();

  section("1. Inputs and research ranges");
  headers(["Item", "Low value", "Base", "High value", "Source", "Note"]);

  at.sdeMult = put("input", [
    "SDE multiple, research range",
    2,
    3.3,
    4,
    "Input",
    "Published owner-run band is about 2.0x to 4.0x. Base is the ecommerce average."
  ], { format: "multiple", inputs: [1, 2, 3] });

  at.statedMult = put("input", [
    "Stated earnings multiple",
    3,
    4,
    5,
    "Input",
    "Applied to net income, EBIT, EBITDA and SDE."
  ], { format: "multiple", inputs: [1, 2, 3] });

  at.rf = put("input", [
    "Risk-free rate",
    0.0418,
    "",
    "",
    "Input",
    "Damodaran, US 10-year Treasury at 1 Jan 2026, 4.18%."
  ], { format: "pct", inputs: [1] });

  at.erp = put("input", [
    "Equity risk premium",
    0.0423,
    "",
    "",
    "Input",
    "Damodaran, implied US ERP at the start of 2026, 4.23%."
  ], { format: "pct", inputs: [1] });

  at.premium = put("input", [
    "Size, owner and illiquidity premium",
    0.1159,
    "",
    "",
    "Input",
    "Closes the gap from a listed retail cost of capital (about 7%) to 20%."
  ], { format: "pct", inputs: [1] });

  at.spread = put("input", [
    "Scenario spread",
    "",
    0.05,
    "",
    "Input",
    "Added to the base rate for the low-value case, and taken off for the high-value case."
  ], { format: "pct", inputs: [2] });

  at.discount = put("pct", [
    "Discount rate",
    "=" + lock(at.rf, 2) + "+" + lock(at.erp, 2) + "+" + lock(at.premium, 2) + "+" + lock(at.spread, 3),
    "=" + lock(at.rf, 2) + "+" + lock(at.erp, 2) + "+" + lock(at.premium, 2),
    "=" + lock(at.rf, 2) + "+" + lock(at.erp, 2) + "+" + lock(at.premium, 2) + "-" + lock(at.spread, 3),
    "Calc",
    "Debt is zero, so this rate discounts free cash flow. Listed retail WACC is a reference only."
  ], { format: "pct" });

  at.growth = put("input", [
    "Near-term growth, years 1 to 5",
    0,
    0.03,
    0.08,
    "Input",
    "Judgment. Trailing sales growth is shown below and is not used here."
  ], { format: "pct", inputs: [1, 2, 3] });

  at.terminal = put("input", [
    "Terminal growth",
    0,
    0.02,
    0.03,
    "Input",
    "Long-run inflation band. Must stay below the discount rate in that column."
  ], { format: "pct", inputs: [1, 2, 3] });

  at.years = put("input", [
    "Explicit forecast years",
    5,
    5,
    5,
    "Input",
    "The year rows below are built for 5 years. The tie-out flags any other number."
  ], { format: "int", inputs: [1, 2, 3] });

  at.bufferMonths = put("input", [
    "Cash buffer, months of operating expenses",
    "",
    3,
    "",
    "Input",
    "Same cushion described in the KPI commentary. The dollar buffer is calculated below."
  ], { format: "int", inputs: [2] });

  at.maintSwitch = put("input", [
    "Maintenance capex switch",
    "",
    1,
    "",
    "Input",
    "1 = depreciation is maintenance capex. 0 = use the manual amount on the next row."
  ], { format: "int", inputs: [2] });

  at.maintManual = put("input", [
    "Manual maintenance capex",
    "",
    0,
    "",
    "Input",
    "Used only when the switch is 0. Leave at 0 while the switch is 1."
  ], { format: "money", inputs: [2] });

  at.ownerAdd = put("input", [
    "Owner wage add-back",
    "",
    0,
    "",
    "Input",
    "Wages are not split between the owner and staff, so this stays at 0."
  ], { format: "money", inputs: [2] });

  blank();
  note("FE International, 22 Sep 2026: owner-operated ecommerce about 2.0x to 4.0x SDE, a typical store near 3.0x.");
  note("https://www.feinternational.com/blog/value-and-sell-an-e-commerce-business");
  note("BizBuySell website and ecommerce sales average about 3.3x SDE (published figures 3.28x to 3.43x).");
  note("https://www.websiteclosers.com/resources/ebitda-and-sde-multiples-by-industry/");
  note("https://www.equidam.com/ecommerce-startup-valuation/");
  note("Eightx, 11 Jun 2026: brands under $5m of revenue about 2.5x to 3.5x SDE. Acquire.com, 28 Sep 2026: ecommerce about 2x to 4x profit.");
  note("https://eightx.co/blog/how-ecommerce-brands-are-valued");
  note("https://blog.acquire.com/business-valuation-multiples-by-industry/");
  note("Damodaran, January 2026: Treasury 4.18% and implied ERP 4.23%. Listed US retail cost of capital is about 7.3%.");
  note("http://pages.stern.nyu.edu/~adamodar/");
  note("Secret CFO, Maintainable free cash flow, 10 Jan 2026, forwarded by Drake Gens on 8 Dec 2026.");
  note("Maintenance capex replaces worn-out assets so current sales can continue. Growth capex expands capacity.");

  blank();
  section("2. Linked figures");
  headers(["Line", "Amount", "", "", "Source", "Note"]);

  at.revenue = moneyRow("Total net revenue", "=" + pl("Total net revenue"), "", "", "P&L", "Year to date column.");
  at.revenuePrior = moneyRow("Total net revenue, prior year", "=" + plPrior("Total net revenue"), "", "", "P&L FY2025", "Context for growth. Not a forecast input.");
  at.growthActual = put("pct", [
    "Trailing sales growth",
    "=" + ref(at.revenue, 2) + "/" + ref(at.revenuePrior, 2) + "-1",
    "",
    "",
    "P&L",
    "FY2026 against FY2025. The forecast uses the growth inputs above."
  ], { format: "pct" });
  at.gross = moneyRow("Gross profit", "=" + pl("Gross profit"), "", "", "P&L", "Year to date column.");
  at.ebit = moneyRow("Operating income (EBIT)", "=" + pl("Operating income"), "", "", "P&L", "No interest line, so EBIT is operating income.");
  at.dep = moneyRow("Depreciation", "=" + pl("Depreciation"), "", "", "P&L", "Year to date column. Maintenance-capex proxy.");
  at.tax = moneyRow("Income tax expense", "=" + pl("Income tax expense"), "", "", "P&L", "Year to date column.");
  at.ni = moneyRow("Net income", "=" + pl("Net income"), "", "", "P&L", "Year to date column.");
  at.wages = moneyRow("Wages", "=" + pl("Wages"), "", "", "P&L", "Not split between the owner and staff. Not added back.");
  at.opex = moneyRow("Total operating expenses", "=" + pl("Total operating expenses"), "", "", "P&L", "Used for the cash buffer.");
  at.interest = moneyRow("Interest expense", "=IFERROR(" + pl("Interest expense") + ",0)", "", "", "P&L", "No interest line on P&L FY2026, so the formula returns zero.");
  at.cash = moneyRow("Cash", "=" + bs("Cash"), "", "", "BS", "31 Dec 2026 column.");
  at.assets = moneyRow("Total assets", "=" + bs("Total assets"), "", "", "BS", "31 Dec 2026 column.");
  at.liabilities = moneyRow("Total liabilities", "=" + bs("Total liabilities"), "", "", "BS", "31 Dec 2026 column. No borrowings.");
  at.drawings = moneyRow("Member drawings, cash paid", "=-(" + cfSum("Member drawings") + ")", "", "", "CF", "Monthly drawings, shown as a positive. Not an expense, so not in SDE.");
  at.ocf = moneyRow("Operating cash flow", "=" + cfSum("Net cash from operating activities"), "", "", "CF", "Sum of the twelve months.");
  at.capex = moneyRow("Cash paid for equipment", "=-(" + cfSum("Payment for property, plant and equipment") + ")", "", "", "CF", "One payment, in June 2026. The line is not split.");
  at.web = moneyRow("Website and software", "=" + bs("Website and software"), "", "", "BS", "Gross cost, 31 Dec 2026.");
  at.equip = moneyRow("Warehouse equipment", "=" + bs("Warehouse equipment"), "", "", "BS", "Gross cost, 31 Dec 2026.");
  at.accum = moneyRow("Accumulated depreciation", "=" + bs("Accumulated depreciation"), "", "", "BS", "Credit balance, so the amount is negative.");
  at.webPrior = moneyRow("Website and software, opening", "=" + bsPrior("Website and software"), "", "", "BS FY2025", "31 Dec 2025.");
  at.equipPrior = moneyRow("Warehouse equipment, opening", "=" + bsPrior("Warehouse equipment"), "", "", "BS FY2025", "31 Dec 2025.");
  at.accumPrior = moneyRow("Accumulated depreciation, opening", "=" + bsPrior("Accumulated depreciation"), "", "", "BS FY2025", "31 Dec 2025.");

  blank();
  section("3. Maintenance and growth capex");
  headers(["Line", "Amount", "", "", "Source", "Note"]);
  note("The cash flow has one equipment line. Depreciation stands in for maintenance capex while the switch is 1.");
  at.maint = moneyRow(
    "Maintenance capex",
    "=IF(" + lock(at.maintSwitch, 3) + "=1," + ref(at.dep, 2) + "," + lock(at.maintManual, 3) + ")",
    "",
    "",
    "Calc",
    "Spend required to keep current capacity."
  );
  at.growthCapex = moneyRow(
    "Growth capex",
    "=" + ref(at.capex, 2) + "-" + ref(at.maint, 2),
    "",
    "",
    "Calc",
    "Cash paid for equipment, minus maintenance capex."
  );
  at.capexTotal = put("total", [
    "Capex, maintenance plus growth",
    "=SUM(" + ref(at.maint, 2) + ":" + ref(at.growthCapex, 2) + ")",
    "",
    "",
    "Calc",
    "Ties to cash paid for equipment."
  ], { format: "money" });
  at.grossAdd = moneyRow(
    "Increase in gross equipment",
    "=(" + ref(at.web, 2) + "-" + ref(at.webPrior, 2) + ")+(" + ref(at.equip, 2) + "-" + ref(at.equipPrior, 2) + ")",
    "",
    "",
    "BS",
    "Website and warehouse equipment, closing minus opening."
  );

  blank();
  section("4. Earnings used in the multiples");
  headers(["Line", "Amount", "", "", "Source", "Note"]);
  const sdeStart = moneyRow("Net income", "=" + ref(at.ni, 2), "", "", "P&L", "Starting point for SDE.");
  moneyRow("Depreciation", "=" + ref(at.dep, 2), "", "", "P&L", "Non-cash add-back.");
  moneyRow("Interest", "=" + ref(at.interest, 2), "", "", "P&L", "Zero on these books.");
  moneyRow("Income tax", "=" + ref(at.tax, 2), "", "", "P&L", "Zero on these books.");
  const sdeEnd = moneyRow("Owner wage add-back", "=" + lock(at.ownerAdd, 3), "", "", "Input", "Zero, because wages are not split and drawings are not an expense.");
  at.sde = put("total", [
    "Seller's discretionary earnings",
    "=SUM(" + ref(sdeStart, 2) + ":" + ref(sdeEnd, 2) + ")",
    "",
    "",
    "Calc",
    "Equals EBITDA while interest, tax and the owner add-back are zero."
  ], { format: "money" });

  const ebitdaStart = moneyRow("EBIT", "=" + ref(at.ebit, 2), "", "", "P&L", "");
  const ebitdaEnd = moneyRow("Depreciation", "=" + ref(at.dep, 2), "", "", "P&L", "");
  at.ebitda = put("total", [
    "EBITDA",
    "=SUM(" + ref(ebitdaStart, 2) + ":" + ref(ebitdaEnd, 2) + ")",
    "",
    "",
    "Calc",
    "Operating income plus depreciation."
  ], { format: "money" });

  blank();
  section("5. Free cash flow");
  headers(["Line", "Amount", "", "", "Source", "Note"]);
  moneyRow("Operating cash flow", "=" + ref(at.ocf, 2), "", "", "CF", "");
  moneyRow("Cash paid for equipment", "=" + ref(at.capex, 2), "", "", "CF", "All capex, maintenance and growth.");
  at.fcf = moneyRow("Free cash flow", "=" + ref(at.ocf, 2) + "-" + ref(at.capex, 2), "", "", "Calc", "Operating cash flow minus capex.");
  moneyRow("Maintenance capex", "=" + ref(at.maint, 2), "", "", "Calc", "");
  at.ownerFcf = moneyRow("Owner-earnings cash flow", "=" + ref(at.ocf, 2) + "-" + ref(at.maint, 2), "", "", "Calc", "Operating cash flow minus maintenance capex only.");
  at.wc = moneyRow(
    "Working capital invested",
    "=" + ref(at.ni, 2) + "+" + ref(at.dep, 2) + "-" + ref(at.ocf, 2),
    "",
    "",
    "Calc",
    "Profit plus depreciation, minus operating cash flow. Mostly inventory."
  );

  function grow(fcfRow, c, year) {
    return "=" + lock(fcfRow, 2) + "*(1+" + lock(at.growth, c) + ")^" + year;
  }
  function terminal(cashRow, c) {
    return "=" + ref(cashRow, c) + "*(1+" + lock(at.terminal, c) + ")/(" + lock(at.discount, c) + "-" + lock(at.terminal, c) + ")";
  }
  function present(cashRow, c, year) {
    return "=" + ref(cashRow, c) + "/(1+" + lock(at.discount, c) + ")^" + year;
  }

  function addDcf(title, fcfRow, blurb) {
    blank();
    section(title);
    headers(["Line", "Low value", "Base", "High value", "Source", "Note"]);
    note(blurb);
    const cashRows = [];
    for (let year = 1; year <= 5; year++) {
      cashRows.push(scenarioFormulas(
        "Year " + year + " cash flow",
        function (c) { return grow(fcfRow, c, year); },
        "Calc",
        year === 1 ? "FY2026 cash flow, grown at the near-term rate." : ""
      ));
    }
    const tv = scenarioFormulas(
      "Terminal value",
      function (c) { return terminal(cashRows[4], c); },
      "Calc",
      "Year-5 cash flow grown one year at the terminal rate, then capitalized."
    );
    const pvRows = [];
    for (let year = 1; year <= 5; year++) {
      pvRows.push(scenarioFormulas(
        "Present value, year " + year,
        function (c) { return present(cashRows[year - 1], c, year); },
        "Calc",
        ""
      ));
    }
    const pvTv = scenarioFormulas(
      "Present value of the terminal value",
      function (c) {
        return "=" + ref(tv, c) + "/(1+" + lock(at.discount, c) + ")^" + lock(at.years, c);
      },
      "Calc",
      "Discounted over the explicit forecast years."
    );
    return put("total", [
      "DCF value",
      "=SUM(" + ref(pvRows[0], 2) + ":" + ref(pvTv, 2) + ")",
      "=SUM(" + ref(pvRows[0], 3) + ":" + ref(pvTv, 3) + ")",
      "=SUM(" + ref(pvRows[0], 4) + ":" + ref(pvTv, 4) + ")",
      "Calc",
      "Sum of the present values above."
    ], { format: "money" });
  }

  at.dcf = addDcf(
    "6. DCF - free cash flow",
    at.fcf,
    "Discounts operating cash flow after all capex. No debt, so this is also an equity value before spare cash."
  );
  at.dcfOwner = addDcf(
    "7. DCF - owner earnings",
    at.ownerFcf,
    "Same rates and growth. Deducts maintenance capex only. Matches section 6 while growth capex is zero."
  );

  function multipleBlock(title, multRow, blurb) {
    blank();
    section(title);
    headers(["Measure", "Low value", "Base", "High value", "Source", "Note"]);
    note(blurb);
    function apply(label, earnRow, text) {
      return scenarioFormulas(label, function (c) {
        return "=" + lock(earnRow, 2) + "*" + lock(multRow, c);
      }, "Calc", text);
    }
    return {
      ni: apply("Net income", at.ni, "Profit times the multiple."),
      ebit: apply("EBIT", at.ebit, "Operating income times the multiple."),
      ebitda: apply("EBITDA", at.ebitda, "EBIT plus depreciation, times the multiple."),
      sde: apply("SDE", at.sde, "Seller's discretionary earnings times the multiple.")
    };
  }

  at.stated = multipleBlock(
    "8. Earnings multiples - 3x, 4x and 5x",
    at.statedMult,
    "Low value is the 3x column. Base is 4x. High value is 5x."
  );
  at.research = multipleBlock(
    "9. Earnings multiples - research range",
    at.sdeMult,
    "Low value is 2.0x. Base is 3.3x. High value is 4.0x. SDE is the measure buyers of a shop this size usually use."
  );

  blank();
  section("10. Summary");
  headers(["Method", "Low value", "Base", "High value", "Source", "Note"]);
  const summaryStart = put("money", [
    "DCF, free cash flow",
    "=" + ref(at.dcf, 2),
    "=" + ref(at.dcf, 3),
    "=" + ref(at.dcf, 4),
    "Calc",
    "Section 6."
  ], { format: "money" });
  put("money", [
    "DCF, owner earnings",
    "=" + ref(at.dcfOwner, 2),
    "=" + ref(at.dcfOwner, 3),
    "=" + ref(at.dcfOwner, 4),
    "Calc",
    "Section 7."
  ], { format: "money" });
  put("money", [
    "Net income, 3x 4x 5x",
    "=" + ref(at.stated.ni, 2),
    "=" + ref(at.stated.ni, 3),
    "=" + ref(at.stated.ni, 4),
    "Calc",
    "Section 8."
  ], { format: "money" });
  put("money", [
    "EBIT, 3x 4x 5x",
    "=" + ref(at.stated.ebit, 2),
    "=" + ref(at.stated.ebit, 3),
    "=" + ref(at.stated.ebit, 4),
    "Calc",
    "Section 8. Equals the net income row while tax is zero."
  ], { format: "money" });
  put("money", [
    "EBITDA, 3x 4x 5x",
    "=" + ref(at.stated.ebitda, 2),
    "=" + ref(at.stated.ebitda, 3),
    "=" + ref(at.stated.ebitda, 4),
    "Calc",
    "Section 8."
  ], { format: "money" });
  put("money", [
    "SDE, 3x 4x 5x",
    "=" + ref(at.stated.sde, 2),
    "=" + ref(at.stated.sde, 3),
    "=" + ref(at.stated.sde, 4),
    "Calc",
    "Section 8. Equals the EBITDA row on these books."
  ], { format: "money" });
  put("money", [
    "Net income, research range",
    "=" + ref(at.research.ni, 2),
    "=" + ref(at.research.ni, 3),
    "=" + ref(at.research.ni, 4),
    "Calc",
    "Section 9."
  ], { format: "money" });
  put("money", [
    "EBIT, research range",
    "=" + ref(at.research.ebit, 2),
    "=" + ref(at.research.ebit, 3),
    "=" + ref(at.research.ebit, 4),
    "Calc",
    "Section 9."
  ], { format: "money" });
  put("money", [
    "EBITDA, research range",
    "=" + ref(at.research.ebitda, 2),
    "=" + ref(at.research.ebitda, 3),
    "=" + ref(at.research.ebitda, 4),
    "Calc",
    "Section 9."
  ], { format: "money" });
  const summaryEnd = put("money", [
    "SDE, research range",
    "=" + ref(at.research.sde, 2),
    "=" + ref(at.research.sde, 3),
    "=" + ref(at.research.sde, 4),
    "Calc",
    "Section 9. Primary market range for an owner-run shop."
  ], { format: "money" });

  at.rangeLow = put("total", [
    "Full range, low",
    "=MIN(" + ref(summaryStart, 2) + ":" + ref(summaryEnd, 2) + ")",
    "",
    "",
    "Calc",
    "Lowest low-value result on the rows above."
  ], { format: "money" });
  at.rangeHigh = put("total", [
    "Full range, high",
    "",
    "",
    "=MAX(" + ref(summaryStart, 4) + ":" + ref(summaryEnd, 4) + ")",
    "Calc",
    "Highest high-value result on the rows above."
  ], { format: "money" });

  at.buffer = moneyRow(
    "Cash buffer",
    "=ROUND(" + ref(at.opex, 2) + "/12*" + lock(at.bufferMonths, 3) + ",0)",
    "",
    "",
    "Calc",
    "Operating expenses divided by 12, times the buffer months."
  );
  at.spare = put("money", [
    "Spare cash",
    "",
    "=MAX(0," + ref(at.cash, 2) + "-" + ref(at.buffer, 2) + ")",
    "",
    "BS",
    "Cash above the buffer. Debt is zero, so nothing is deducted."
  ], { format: "money" });
  at.suggested = put("money", [
    "Suggested operating value",
    "",
    "=ROUND(IF(" + ref(at.dcf, 3) + "=" + ref(at.dcfOwner, 3) + ",MEDIAN(" + ref(at.dcf, 3) + "," + ref(at.stated.ni, 3) + "," + ref(at.stated.ebitda, 3) + "," + ref(at.research.sde, 3) + "),MEDIAN(" + ref(at.dcf, 3) + "," + ref(at.dcfOwner, 3) + "," + ref(at.stated.ni, 3) + "," + ref(at.stated.ebitda, 3) + "," + ref(at.research.sde, 3) + ")),0)",
    "",
    "Calc",
    "Middle of the base cases. The two DCF cases are counted once while they match."
  ], { format: "money" });
  at.equity = put("total", [
    "Suggested equity value",
    "",
    "=SUM(" + ref(at.spare, 3) + ":" + ref(at.suggested, 3) + ")",
    "",
    "Calc",
    "Spare cash plus the suggested operating value."
  ], { format: "money" });

  blank();
  section("11. Football field data");
  const chartStart = headers(["Method", "Start", "Span", "", "", ""]);
  for (let row = summaryStart; row <= summaryEnd; row++) {
    put("money", [
      "=" + ref(row, 1),
      "=" + ref(row, 2),
      "=" + ref(row, 4) + "-" + ref(row, 2),
      "",
      "Calc",
      "Start is the low value. Span runs from the low to the high."
    ], { format: "money" });
  }
  const chartEnd = rows.length;

  blank();
  const chartSlot = put("blank", ["", "", "", "", "", ""]);
  for (let i = 0; i < 20; i++) blank();

  section("12. Plain English");
  note("This is a small owner-run online shop. Buyers of shops this size usually start from seller's discretionary earnings.");
  note("The published owner-run range is about 2.0x to 4.0x SDE. Recent website and ecommerce sales average about 3.3x.");
  note("The suggested operating value is the middle of the base DCF, 4x net income, 4x EBITDA and 3.3x SDE.");
  note("That middle sits close to 4x this year's profit and close to the 3.3x SDE result.");
  note("Free cash flow is below profit because cash went into equipment and into a higher stock and receivable balance.");
  note("The DCF grows that lower cash flow, so it prices a repeat of this year's working-capital build. That is why it sits under the multiples.");
  note("The June equipment payment is a single line. Maintenance capex equals depreciation. Growth capex is the remainder.");
  note("On these books the two amounts match, net equipment is unchanged, and the two DCF versions match.");
  note("There is no debt. Cash above three months of operating expenses is spare and is added after the operating value.");
  note("Wages are not split. Drawings are distributions. SDE adds back depreciation, interest and tax. Interest and tax are zero, so SDE equals EBITDA.");

  blank();
  section("13. Tie-out");
  headers(["Check", "Difference", "", "", "Source", "Note"]);
  put("money", [
    "Capex total against cash paid",
    "=" + ref(at.capexTotal, 2) + "-" + ref(at.capex, 2),
    "",
    "",
    "Calc",
    "Zero when maintenance plus growth equals the cash payment."
  ], { format: "money" });
  put("money", [
    "Gross equipment increase against cash paid",
    "=" + ref(at.grossAdd, 2) + "-" + ref(at.capex, 2),
    "",
    "",
    "BS",
    "Zero when the cash payment equals the increase in gross cost. No disposals on these books."
  ], { format: "money" });
  put("money", [
    "Depreciation against the change in accumulated depreciation",
    "=" + ref(at.dep, 2) + "-(" + ref(at.accumPrior, 2) + "-" + ref(at.accum, 2) + ")",
    "",
    "",
    "BS",
    "Zero when the P&L charge equals the movement on the balance sheet."
  ], { format: "money" });
  put("money", [
    "Free cash flow identity",
    "=" + ref(at.fcf, 2) + "-(" + ref(at.ocf, 2) + "-" + ref(at.capex, 2) + ")",
    "",
    "",
    "Calc",
    "Zero when free cash flow equals operating cash flow minus capex."
  ], { format: "money" });
  put("money", [
    "Owner-earnings identity",
    "=" + ref(at.ownerFcf, 2) + "-(" + ref(at.ocf, 2) + "-" + ref(at.maint, 2) + ")",
    "",
    "",
    "Calc",
    "Zero when owner earnings equal operating cash flow minus maintenance capex."
  ], { format: "money" });
  put("money", [
    "Base discount against the build-up",
    "=" + ref(at.discount, 3) + "-(" + ref(at.rf, 2) + "+" + ref(at.erp, 2) + "+" + ref(at.premium, 2) + ")",
    "",
    "",
    "Calc",
    "Zero when the base rate equals the three build-up inputs."
  ], { format: "money" });
  put("text", [
    "Terminal growth below the discount rate",
    "=IF(AND(" + ref(at.terminal, 2) + "<" + ref(at.discount, 2) + "," + ref(at.terminal, 3) + "<" + ref(at.discount, 3) + "," + ref(at.terminal, 4) + "<" + ref(at.discount, 4) + ")," + '"OK","Check"',
    "",
    "",
    "Calc",
    "OK when every terminal rate is below its discount rate."
  ], { format: "text" });
  put("text", [
    "Forecast is 5 years",
    "=IF(AND(" + ref(at.years, 2) + "=5," + ref(at.years, 3) + "=5," + ref(at.years, 4) + "=5)," + '"OK","This layout is built for 5 years"',
    "",
    "",
    "Calc",
    "The year rows are five lines. Change the script if the forecast length changes."
  ], { format: "text" });
  put("text", [
    "Balance sheet balances",
    "=IF(ABS(" + ref(at.assets, 2) + "-" + ref(at.liabilities, 2) + "-(" + bs("Total members' equity") + "))<1," + '"OK","Check"',
    "",
    "",
    "BS",
    "OK when assets equal liabilities plus members' equity."
  ], { format: "text" });

  return {
    rows: rows,
    chartStart: chartStart,
    chartEnd: chartEnd,
    chartSlot: chartSlot
  };
}

function formatSheet_(sheet, rows) {
  const navy = "#1F3864";
  const ink = "#1A2332";
  const line = "#E3E6EA";
  const white = "#FFFFFF";
  const last = rows.length;

  sheet.setHiddenGridlines(true);
  sheet.setFrozenRows(0);
  sheet.setFrozenColumns(0);
  sheet.setRowHeights(1, Math.max(last, 1), 22);
  sheet.setColumnWidths(1, 6, 220);

  const all = sheet.getRange(1, 1, last, 6);
  all.setFontFamily("Arial");
  all.setFontSize(10);
  all.setFontColor(ink);
  all.setBackground(white);
  all.setVerticalAlignment("middle");
  all.setWrap(false);
  all.setBorder(false, false, false, false, false, false);

  const formats = {
    money: "#,##0; (#,##0);\"-\"",
    pct: "0.0%",
    multiple: '0.00"x"',
    int: "0"
  };

  rows.forEach(function (row, index) {
    const r = index + 1;
    const range = sheet.getRange(r, 1, 1, 6);
    if (row.kind === "section") {
      range.merge();
      range.setBackground(navy);
      range.setFontColor(white);
      range.setFontWeight("bold");
      range.setHorizontalAlignment("left");
      return;
    }
    if (row.kind === "note") {
      range.merge();
      range.setFontColor(ink);
      range.setFontStyle("italic");
      range.setHorizontalAlignment("left");
      return;
    }
    if (row.kind === "header") {
      range.setBackground(navy);
      range.setFontColor(white);
      range.setFontWeight("bold");
      range.setHorizontalAlignment("left");
      sheet.getRange(r, 2, 1, 3).setHorizontalAlignment("right");
      return;
    }
    if (row.kind === "blank") return;

    sheet.getRange(r, 1).setHorizontalAlignment("left");
    sheet.getRange(r, 2, 1, 3).setHorizontalAlignment("right");
    sheet.getRange(r, 5, 1, 2).setHorizontalAlignment("left");
    if (formats[row.format]) {
      sheet.getRange(r, 2, 1, 3).setNumberFormat(formats[row.format]);
    }
    if (row.kind === "total") {
      range.setFontWeight("bold");
      range.setFontColor(navy);
      range.setBorder(true, false, false, false, false, false, navy, SpreadsheetApp.BorderStyle.SOLID);
    } else {
      range.setBorder(false, false, true, false, false, false, line, SpreadsheetApp.BorderStyle.SOLID);
    }
    (row.inputs || []).forEach(function (offset) {
      sheet.getRange(r, offset + 1).setBorder(true, true, true, true, false, false, navy, SpreadsheetApp.BorderStyle.SOLID);
    });
  });
}
