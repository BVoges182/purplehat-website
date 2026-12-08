function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function formatValue(value, format) {
  if (value == null || value === "") return "—";
  if (typeof value === "string") return value;
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  if (format === "percent" || format === "percent1" || format === "percent2") {
    const digits = format === "percent2" ? 2 : format === "percent1" ? 1 : 0;
    return new Intl.NumberFormat("en-US", {
      style: "percent",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(n);
  }
  if (format === "multiple") {
    return `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`;
  }
  if (format === "money" || format === "money2") {
    const digits = format === "money2" ? 2 : 0;
    const body = `$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
    return n < 0 ? `(${body})` : body;
  }
  const digits = format === "number2" ? 2 : format === "number1" ? 1 : Math.abs(n) >= 100 ? 0 : 2;
  return n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits === 0 ? 0 : Math.min(digits, 2) });
}

function money(value) {
  return formatValue(value, "money");
}

function cents(share) {
  if (!Number.isFinite(share)) return "";
  const n = share * 100;
  const digits = Math.abs(n) >= 10 || Math.abs(n) < 0.05 ? 0 : 1;
  const text = n.toFixed(digits).replace(/\.0$/, "");
  return `${text}¢`;
}

function sectionBy(pack, key) {
  return (pack.kpis?.sections || []).find((section) => section.key === key) || null;
}

function findRow(section, pattern) {
  const test = pattern instanceof RegExp ? (label) => pattern.test(label) : (label) => label.toLowerCase() === String(pattern).toLowerCase();
  for (const block of section?.blocks || []) {
    const row = block.rows.find((item) => test(item.label));
    if (row) return row;
  }
  return null;
}

function num(row, key) {
  const value = row?.values?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function statementValue(section, label) {
  const row = (section?.rows || []).find((item) => String(item.label || "").trim().toLowerCase() === label.toLowerCase());
  if (!row) return null;
  const columns = section.columns || [];
  const index = columns.findIndex((column) => /year to date/i.test(column));
  const at = index >= 0 ? index : 0;
  const value = row.values?.[at];
  return typeof value === "number" ? value : null;
}

function labelsFrom(section) {
  const blocks = section?.blocks || [];
  const block = blocks.find((item) => item.columns.some((column) => /^fy\s*20/i.test(column.label)))
    || blocks.find((item) => item.columns.some((column) => column.key === "fy2026" || column.key === "fy2025"));
  if (!block) return null;
  return {
    current: block.columns.find((column) => column.key === "fy2026")?.label || "This year",
    prior: block.columns.find((column) => column.key === "fy2025")?.label || "Prior year",
  };
}

function yearLabels(section, pack) {
  return labelsFrom(section)
    || labelsFrom(sectionBy(pack || {}, "profitability"))
    || { current: "This year", prior: "Prior year" };
}

function threeThings(text) {
  const parts = String(text || "").split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const opening = parts.find((part) => !/^(key concern|suggestion)\b/i.test(part));
  const concern = parts.find((part) => /^key concern\b/i.test(part));
  const suggestion = parts.find((part) => /^suggestion\b/i.test(part));
  return [opening, concern, suggestion].filter(Boolean).slice(0, 3).map((part) => {
    const body = part.replace(/^(key concern\s*&\s*remedies|suggestion)\s*/i, "").trim();
    const match = body.match(/^(.+?[.])(?:\s+([\s\S]+))?$/);
    return {
      title: (match ? match[1] : body).replace(/\.$/, ""),
      body: match?.[2]?.trim() || "",
    };
  });
}

function columnValue(section, label, columnTest) {
  const row = (section?.rows || []).find((item) => String(item.label || "").trim().toLowerCase() === label.toLowerCase());
  if (!row) return null;
  const columns = section.columns || [];
  const index = columns.findIndex((column) => columnTest(String(column || "")));
  if (index < 0) return null;
  const value = row.values?.[index];
  return typeof value === "number" ? value : null;
}

function statedPriorShares(text) {
  const body = String(text || "");
  const payroll = body.match(/payroll[^.\n]{0,180}?(\d+(?:\.\d+)?)\s*%\s*of revenue in both years/i);
  const rent = body.match(/rent fell from (\d+(?:\.\d+)?)\s*% to (\d+(?:\.\d+)?)\s*%/i);
  if (!payroll || !rent) return null;
  const payrollShare = Number(payroll[1]) / 100;
  const rentShare = Number(rent[1]) / 100;
  if (!(payrollShare >= 0) || !(rentShare >= 0)) return null;
  return { payrollShare, rentShare };
}

function priorCostSplit(pack, section, priorRevenue, priorExpenses) {
  const priorYear = (column) => /fy\s*2025|prior year/i.test(column);
  const wages = columnValue(pack.profit, "Wages", priorYear);
  const rent = columnValue(pack.profit, "Warehouse rent", priorYear);
  if (wages != null && rent != null && priorExpenses != null) {
    return { payroll: wages, rent, other: priorExpenses - wages - rent };
  }
  const stated = statedPriorShares(section?.commentary);
  if (!stated || priorRevenue == null || priorExpenses == null) return null;
  const payroll = stated.payrollShare * priorRevenue;
  const rentAmount = stated.rentShare * priorRevenue;
  const other = priorExpenses - payroll - rentAmount;
  if (payroll < 0 || rentAmount < 0 || other < -1) return null;
  return { payroll, rent: rentAmount, other: Math.max(0, other) };
}

function salesDollarParts({ revenue, cogs, payroll, rent, other, profit }) {
  if (!revenue) return [];
  const parts = [];
  if (cogs != null) parts.push({ tone: "goods", label: "goods", amount: cogs / revenue });
  if (payroll != null) parts.push({ tone: "payroll", label: "Payroll", amount: payroll / revenue });
  if (rent != null) parts.push({ tone: "rent", label: "Rent", amount: rent / revenue });
  if (other != null) parts.push({ tone: "other", label: "Other running costs", amount: other / revenue });
  if (profit != null) {
    parts.push({
      tone: profit >= 0 ? "profit" : "short",
      label: profit >= 0 ? "Profit" : "Shortfall",
      amount: Math.abs(profit) / revenue,
    });
  }
  return parts;
}

function paintSegments(parts, markerValue) {
  const positive = parts.filter((part) => part.amount > 0.0005);
  const sum = positive.reduce((total, part) => total + part.amount, 0);
  const scale = Math.max(sum, markerValue || 0, 0.0001);
  return {
    segments: positive.map((part) => ({
      ...part,
      width: (part.amount / scale) * 100,
      display: part.display || (part.amount >= 1.5
        ? `${part.amount.toFixed(1)}× ${part.label.toLowerCase()}`
        : `${cents(part.amount)} ${part.label.toLowerCase()}`),
    })),
    marker: markerValue ? { at: (markerValue / scale) * 100 } : null,
  };
}

function profitabilityBrief(pack, section) {
  const years = yearLabels(section, pack);
  const revenue = num(findRow(section, "Total Revenue"), "fy2026");
  const priorRevenue = num(findRow(section, "Total Revenue"), "fy2025");
  const cogs = statementValue(pack.profit, "Total cost of goods sold");
  const wages = statementValue(pack.profit, "Wages");
  const rent = statementValue(pack.profit, "Warehouse rent");
  const opex = statementValue(pack.profit, "Total operating expenses");
  const profit = num(findRow(section, "Net Income"), "fy2026");
  const priorProfit = num(findRow(section, "Net Income"), "fy2025");
  const priorGross = num(findRow(section, "Gross Profit"), "fy2025");
  const priorExpenses = num(findRow(section, "Total Expenses"), "fy2025");
  const current = salesDollarParts({
    revenue,
    cogs,
    payroll: wages,
    rent,
    other: opex != null && wages != null && rent != null ? opex - wages - rent : null,
    profit,
  });
  const priorSplit = priorCostSplit(pack, section, priorRevenue, priorExpenses);
  const prior = salesDollarParts({
    revenue: priorRevenue,
    cogs: priorRevenue != null && priorGross != null ? priorRevenue - priorGross : null,
    payroll: priorSplit?.payroll ?? null,
    rent: priorSplit?.rent ?? null,
    other: priorSplit?.other ?? null,
    profit: priorProfit,
  });
  const currentBar = paintSegments(current, 1);
  const priorBar = paintSegments(prior, 1);
  const margin = findRow(section, /gross profit margin/i);
  return {
    title: "Profitability - Where Every Sales Dollar Goes",
    lede: `What happens to each ${pack.currency || "$"}1 of sales in ${years.current}`,
    legend: [
      ["goods", "Cost of goods"],
      ["payroll", "Payroll"],
      ["rent", "Rent"],
      ["other", "Other running costs"],
      ["profit", "Profit"],
      ["short", "Shortfall"],
    ],
    rows: [
      { name: years.current, note: revenue == null ? "" : `Revenue ${money(revenue)}`, segments: currentBar.segments },
      { name: years.prior, note: priorRevenue == null ? "" : `Revenue ${money(priorRevenue)}`, segments: priorBar.segments },
    ],
    marker: null,
    caption: "Each slice is a share of that year's sales. A green end is profit left from the dollar. A red end is a loss on the dollar.",
    snapshot: {
      kicker: "Profit snapshot",
      label: `Net income, ${years.current}`,
      figure: money(profit),
      sub: priorProfit == null ? "" : `was ${money(priorProfit)} in ${years.prior}`,
      rows: [
        ["Gross margin", `${formatValue(num(margin, "fy2026"), margin?.formats?.fy2026)} (prior year ${formatValue(num(margin, "fy2025"), margin?.formats?.fy2025)})`],
        ["Operating expenses", formatValue(num(findRow(section, "Total OpEx Margin %"), "fy2026"), findRow(section, "Total OpEx Margin %")?.formats?.fy2026) + " of sales"],
        ["Net margin", formatValue(num(findRow(section, "Net Profit Margin %"), "fy2026"), "percent1")],
      ],
    },
  };
}

function cashBrief(pack, section) {
  const years = yearLabels(section, pack);
  const working = sectionBy(pack, "operating-leverage");
  const cashNow = num(findRow(working, /cash \(checking/i), "fy2026");
  const cashThen = num(findRow(working, /cash \(checking/i), "fy2025");
  const stockNow = num(findRow(working, "Inventory"), "fy2026");
  const stockThen = num(findRow(working, "Inventory"), "fy2025");
  const assetsNow = num(findRow(working, "Total Current Assets"), "fy2026");
  const assetsThen = num(findRow(working, "Total Current Assets"), "fy2025");
  const owedNow = num(findRow(working, "Total Current Liabilities"), "fy2026");
  const owedThen = num(findRow(working, "Total Current Liabilities"), "fy2025");
  function parts(cash, stock, assets, owed) {
    if (!owed) return [];
    const other = assets == null || cash == null || stock == null ? null : assets - cash - stock;
    const built = [
      { tone: "navy", label: "Cash", amount: cash / owed },
      other == null ? null : { tone: "rent", label: "Other current assets", amount: other / owed },
      { tone: "stock", label: "Stock", amount: stock / owed },
    ].filter(Boolean);
    const cover = built.reduce((sum, part) => sum + part.amount, 0);
    if (cover < 1) built.push({ tone: "short", label: "Short", amount: 1 - cover });
    return built;
  }
  const currentBar = paintSegments(parts(cashNow, stockNow, assetsNow, owedNow), 1);
  const priorBar = paintSegments(parts(cashThen, stockThen, assetsThen, owedThen), 1);
  const currentRatio = findRow(section, "Current ratio");
  const quick = findRow(section, "Quick ratio");
  const days = findRow(section, /days inventory/i);
  const runway = findRow(section, /cash runway/i);
  return {
    title: "Cash Flow & Working Capital - For Every $1 You Owe",
    lede: `What the business holds for each ${pack.currency || "$"}1 it has to pay in the next year`,
    legend: [
      ["navy", "Cash"],
      ["rent", "Other current assets"],
      ["stock", "Stock"],
      ["short", "Shortfall"],
    ],
    rows: [
      { name: years.current, note: currentRatio ? `Current ratio ${formatValue(num(currentRatio, "fy2026"), "multiple")}` : "", segments: currentBar.segments, marker: { ...currentBar.marker, label: `${pack.currency || "$"}1.00 owed` } },
      { name: years.prior, note: currentRatio ? `Current ratio ${formatValue(num(currentRatio, "fy2025"), "multiple")}` : "", segments: priorBar.segments, marker: { ...priorBar.marker, label: `${pack.currency || "$"}1.00 owed` } },
    ],
    marker: null,
    caption: "The dashed line is $1 of short-term bills. The bar is what is on hand to cover it. Most of this bar is cash and stock, not a shortfall.",
    snapshot: {
      kicker: "Cash snapshot",
      label: "Days inventory outstanding",
      figure: days ? `${formatValue(num(days, "fy2026"), "number")} days` : "—",
      sub: days ? `was ${formatValue(num(days, "fy2025"), "number")} days in ${years.prior}` : "",
      rows: [
        ["Current ratio", formatValue(num(currentRatio, "fy2026"), "multiple")],
        ["Quick ratio", formatValue(num(quick, "fy2026"), "multiple")],
        ["Cash on hand", money(cashNow)],
        ["Cash runway", runway?.values?.fy2026 || "—"],
      ],
    },
  };
}

function financialBrief(pack, section) {
  const years = yearLabels(section, pack);
  const assetsNow = num(findRow(section, "Total assets"), "fy2026");
  const assetsThen = num(findRow(section, "Total assets"), "fy2025");
  const ratioNow = num(findRow(section, "Total liabilities-to-assets"), "fy2026");
  const ratioThen = num(findRow(section, "Total liabilities-to-assets"), "fy2025");
  const debtNow = num(findRow(section, "Total debt"), "fy2026");
  const debtThen = num(findRow(section, "Total debt"), "fy2025");
  const owner = num(findRow(section, "Owner debt"), "fy2026");
  const third = num(findRow(section, "Third-party debt"), "fy2026");
  const oweNow = assetsNow != null && ratioNow != null ? assetsNow * ratioNow : null;
  const oweThen = assetsThen != null && ratioThen != null ? assetsThen * ratioThen : null;
  const scale = Math.max(assetsNow || 0, assetsThen || 0, 1);
  function bar(label, amount, tone) {
    return { label, amount, tone, width: (amount / scale) * 100, display: money(amount) };
  }
  const borrowed = (debtNow || 0) + (owner || 0) + (third || 0);
  return {
    title: "Financial Leverage — Who Funded the Business?",
    lede: borrowed === 0
      ? "There are no loans. This compares what the business owns with the supplier bills and sales tax it still has to pay."
      : "A simple view of who the business has borrowed from, and whether what it owns covers that borrowing.",
    kind: "funding",
    donut: { owner: owner || 0, third: third || 0, total: debtNow },
    groups: [
      { name: years.current, bars: [bar("What we own", assetsNow || 0, "own"), bar("What we owe", oweNow || 0, "owe")] },
      { name: years.prior, bars: [bar("What we own", assetsThen || 0, "own"), bar("What we owe", oweThen || 0, "owe")] },
    ],
    caption: debtNow === 0
      ? `Debt-to-assets is ${formatValue(0, "percent")} in both years. Liabilities are ${money(oweNow)} of ${money(assetsNow)} in ${years.current}.`
      : `Total debt is ${money(debtNow)} in ${years.current} and was ${money(debtThen)} in ${years.prior}.`,
    snapshot: {
      kicker: "Funding snapshot",
      label: debtNow === 0 ? "Borrowed money" : "Total debt",
      figure: debtNow === 0 ? "No debt" : money(debtNow),
      sub: debtThen === 0 ? `also no debt in ${years.prior}` : `was ${money(debtThen)} in ${years.prior}`,
      rows: [
        ["Total assets", money(assetsNow)],
        ["Liabilities", money(oweNow)],
        ["Liabilities to assets", formatValue(ratioNow, "percent1")],
        ["Third-party debt", money(third || 0)],
      ],
    },
  };
}

function operatingBrief(pack, section) {
  const years = yearLabels(section, pack);
  const salesNow = num(findRow(sectionBy(pack, "profitability"), "Total Revenue"), "fy2026");
  const salesThen = num(findRow(sectionBy(pack, "profitability"), "Total Revenue"), "fy2025");
  const monthNow = salesNow == null ? null : salesNow / 12;
  const monthThen = salesThen == null ? null : salesThen / 12;
  const needNow = num(findRow(section, /break-even monthly/i), "fy2026");
  const needThen = num(findRow(section, /break-even monthly/i), "fy2025");
  const safety = findRow(section, /margin of safety/i);
  const fixed = findRow(section, /fixed cost ratio/i);
  const margin = findRow(section, "Gross margin");
  function row(name, sales, need) {
    if (sales == null || need == null) return { name, note: "", segments: [] };
    const scale = Math.max(sales, need, 1);
    const segments = [{ tone: "navy", label: "Monthly sales", amount: sales, width: (sales / scale) * 100, display: `${money(sales)} sales` }];
    if (sales + 1 < need) {
      segments.push({ tone: "short", label: "Still needed", amount: need - sales, width: ((need - sales) / scale) * 100, display: `${money(need - sales)} short` });
    }
    const gap = sales - need;
    return {
      name,
      note: gap >= 0 ? `Cushion ${money(gap)} a month` : `${money(need - sales)} still needed`,
      segments,
      marker: { at: (need / scale) * 100, label: "Break-even" },
    };
  }
  return {
    title: "Operating Leverage — How Far Are Sales From Covering Costs?",
    lede: "Monthly sales against sales needed to cover costs, and how the gap moved",
    legend: [
      ["navy", "Monthly sales"],
      ["cushion", "Cushion"],
      ["short", "Still needed"],
    ],
    rows: [row(years.current, monthNow, needNow), row(years.prior, monthThen, needThen)],
    caption: "Each bar runs to that year's average monthly sales. The dashed line is the monthly sales needed to cover costs.",
    snapshot: {
      kicker: "Cost snapshot",
      label: `Margin of safety, ${years.current}`,
      figure: formatValue(num(safety, "fy2026"), safety?.formats?.fy2026 || "percent1"),
      sub: safety ? `was ${formatValue(num(safety, "fy2025"), safety.formats?.fy2025 || "percent1")} in ${years.prior}` : "",
      rows: [
        ["Monthly sales", money(monthNow)],
        ["Sales needed each month", money(needNow)],
        ["Fixed cost ratio", formatValue(num(fixed, "fy2026"), fixed?.formats?.fy2026)],
        ["Gross margin", formatValue(num(margin, "fy2026"), margin?.formats?.fy2026)],
      ],
    },
  };
}

function briefFor(pack, section) {
  if (section.key === "profitability") return profitabilityBrief(pack, section);
  if (section.key === "cash") return cashBrief(pack, section);
  if (section.key === "financial-leverage") return financialBrief(pack, section);
  if (section.key === "operating-leverage") return operatingBrief(pack, section);
  return null;
}

function legendHtml(items) {
  return `<ul class="legend">${items.map(([tone, label]) => `<li><i class="swatch-${tone}"></i>${esc(label)}</li>`).join("")}</ul>`;
}

function sliceLabel(part) {
  const full = part.display || "";
  const amount = full.split(" ")[0];
  if (part.width < 16) return amount;
  return full;
}

function amountLabel(part) {
  return String(part.display || "").split(" ")[0];
}

function placedBar(segments) {
  let offset = 0;
  const placed = segments.map((part) => {
    const start = offset;
    offset += part.width;
    return { ...part, start };
  });
  return {
    fills: placed.map((part) => `<span class="seg ${part.tone}" style="width:${part.width}%;flex:0 0 ${part.width}%">${part.width >= 8 ? esc(sliceLabel(part)) : ""}</span>`).join(""),
    callouts: placed.filter((part) => part.width < 8).map((part) => {
      const center = part.start + part.width / 2;
      const atEnd = center > 90;
      const left = atEnd ? part.start + part.width : center;
      return `<span class="seg-callout${atEnd ? " end" : ""}" style="left:${left}%">${esc(amountLabel(part))}</span>`;
    }).join(""),
  };
}

function barsHtml(brief) {
  if (brief.kind === "funding") {
    const total = (brief.donut.owner || 0) + (brief.donut.third || 0);
    const ownerPct = total > 0 ? (brief.donut.owner / total) * 100 : 0;
    const donut = total > 0
      ? `<div class="donut" style="background:conic-gradient(#1f3864 0 ${ownerPct}%, #8aa0b8 ${ownerPct}% 100%)"><span>${esc(cents(brief.donut.owner / total))}<small>from the owner</small></span></div>`
      : `<div class="donut" style="background:#d5dde6"><span>No debt<small>nothing borrowed</small></span></div>`;
    const groups = brief.groups.map((group) => `
      <div>
        <strong>${esc(group.name)}</strong>
        ${group.bars.map((bar) => `<div class="hbar"><span>${esc(bar.label)}</span><div class="fill ${bar.tone}" style="width:${Math.max(bar.width, 2)}%">${bar.width >= 16 ? esc(bar.display) : ""}</div>${bar.width < 16 ? `<em>${esc(bar.display)}</em>` : ""}</div>`).join("")}
      </div>`).join("");
    return `<div class="donut-row">${donut}<div>${groups}</div></div><p class="caption">${esc(brief.caption)}</p>`;
  }
  const rows = brief.rows.map((row) => {
    const marker = row.marker || brief.marker;
    const bar = placedBar(row.segments);
    return `<div class="year-row">
      <div><div class="year-name">${esc(row.name)}</div><span class="year-note">${esc(row.note || "")}</span></div>
      <div class="track">
        <div class="bar">${bar.fills}</div>
        ${bar.callouts}
        ${marker ? `<i class="marker" style="left:${marker.at}%"><span class="${marker.at > 72 ? "end" : ""}">${esc(marker.label)}</span></i>` : ""}
      </div>
    </div>`;
  }).join("");
  return `${legendHtml(brief.legend)}${rows}<p class="caption">${esc(brief.caption)}</p>`;
}

function snapshotHtml(snapshot, things) {
  const rows = snapshot.rows.map(([label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`).join("");
  const points = things.map((item, index) => `<div class="thing"><b>${index + 1}</b><div><strong>${esc(item.title)}</strong>${item.body ? `<p>${esc(item.body)}</p>` : ""}</div></div>`).join("");
  return `<div class="split">
    <aside class="snapshot">
      <p class="kicker">${esc(snapshot.kicker)}</p>
      <p class="label">${esc(snapshot.label)}</p>
      <p class="figure">${esc(snapshot.figure)}</p>
      <p class="sub">${esc(snapshot.sub || "")}</p>
      <dl>${rows}</dl>
    </aside>
    <div class="things">${points}</div>
  </div>`;
}

function cellTitle(row, key) {
  const address = row.cells?.[key];
  return address ? ` title="${esc(address)}"` : "";
}

function miniBars(row) {
  const current = num(row, "fy2026");
  const prior = num(row, "fy2025");
  if (current == null && prior == null) return "";
  const scale = Math.max(Math.abs(current || 0), Math.abs(prior || 0), 0.0001);
  const one = (value, klass) => `<div class="mini ${klass}"><span style="width:${Math.min(100, (Math.abs(value || 0) / scale) * 100)}%"></span></div>`;
  return `<div class="pair">${current == null ? "" : one(current, "")}${prior == null ? "" : one(prior, "prior")}</div>`;
}

function tableHtml(block) {
  const heads = block.columns.map((column) => `<th>${esc(column.key.startsWith("movement") || /trend|movement|change/i.test(column.label) ? "Trend" : column.label)}</th>`).join("");
  const body = block.rows.map((row) => {
    const cells = block.columns.map((column) => `<td${cellTitle(row, column.key)}>${esc(formatValue(row.values[column.key], row.formats[column.key]))}</td>`).join("");
    return `<tr class="${row.emphasis ? "emphasis" : ""}"><td>${esc(row.label)}</td>${cells}</tr>`;
  }).join("");
  const title = block.label ? `<h3 class="block-title">${esc(block.label)}</h3>` : `<h3 class="block-title">Figures</h3>`;
  return `${title}<table class="kpis"><thead><tr><th>KPI</th>${heads}</tr></thead><tbody>${body}</tbody></table>`;
}

function tilesHtml(section) {
  const tiles = section.blocks.flatMap((block) => block.rows.map((row) => {
    const currentKey = row.values.fy2026 != null ? "fy2026" : row.values.amount != null ? "amount" : block.columns[0]?.key;
    const priorKey = row.values.fy2025 != null ? "fy2025" : row.values.share != null ? "share" : null;
    const current = currentKey ? formatValue(row.values[currentKey], row.formats[currentKey]) : "—";
    const prior = priorKey ? formatValue(row.values[priorKey], row.formats[priorKey]) : "";
    return `<article class="tile">
      <p class="name">${esc(row.label)}</p>
      <p class="big"${cellTitle(row, currentKey)}>${esc(current)}</p>
      <p class="prior">${prior ? esc(priorLabel(block, priorKey) + " " + prior) : ""}</p>
      ${miniBars(row)}
    </article>`;
  }));
  return `<div class="cards">${tiles.join("")}</div>`;
}

function priorLabel(block, key) {
  return block.columns.find((column) => column.key === key)?.label || "Prior";
}

function thinThings(things) {
  if (!things.length) return "";
  return `<ol class="thin">${things.map((item) => `<li><strong>${esc(item.title)}</strong></li>`).join("")}</ol>`;
}

function analysisHtml(text) {
  const paragraphs = String(text || "").split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  if (!paragraphs.length) return "";
  return `<div class="analysis"><h3>Analysis</h3>${paragraphs.map((part) => `<p>${esc(part)}</p>`).join("")}</div>`;
}

function nav(mode) {
  const items = [
    ["briefs", "A · Briefs", "mockup-a-briefs.html"],
    ["dashboard", "B · Dashboard", "mockup-b-dashboard.html"],
    ["statement", "C · Statement", "mockup-c-statement.html"],
  ];
  return `<nav class="chooser">${items.map(([id, label, href]) => `<a href="${href}"${id === mode ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;
}

function renderKpis(root, pack, mode) {
  if (!pack?.kpis?.sections?.length) {
    root.innerHTML = "<p>This workbook has no KPI Summary sheet.</p>";
    return;
  }
  const sections = pack.kpis.sections.map((section) => {
    const brief = briefFor(pack, section);
    const things = threeThings(section.commentary);
    const years = yearLabels(section, pack);
    const chart = brief ? `<div class="${mode === "briefs" ? "" : "compact"}">${barsHtml(brief)}</div>` : "";
    const cards = snapshotHtml(brief ? brief.snapshot : {
      kicker: "Accounting snapshot",
      label: section.title,
      figure: "Reviewed",
      sub: years.current,
      rows: [["Source", pack.kpis.sheet || "KPI Summary"]],
    }, things);
    const visual = mode === "statement"
      ? `${chart}${thinThings(things)}`
      : mode === "dashboard"
        ? `${chart}${cards}`
        : `${chart}${cards}`;
    const figures = mode === "dashboard" ? tilesHtml(section) : section.blocks.map(tableHtml).join("");
    return `<section class="section">
      <header class="band"><h2>${esc(brief?.title || section.title)}</h2><span>${esc(years.current)} · ${esc(years.prior)}</span></header>
      <div class="sheet">
        ${brief ? `<p class="lede">${esc(brief.lede)}</p>${visual}` : visual}
        ${figures}
        ${analysisHtml(section.commentary)}
      </div>
    </section>`;
  }).join("");
  root.innerHTML = `
    <header class="top">
      <div>
        <p class="eyebrow">Thinking Hat · KPIs</p>
        <h1>${esc(pack.entity || "KPIs")}</h1>
        ${nav(mode)}
      </div>
      <p class="period">${esc(pack.period || "")}<br>${esc(pack.generatedFrom || "")}</p>
    </header>
    ${sections}
    <p class="foot"><span>Figures are read from the uploaded workbook. Hover a number to see its cell.</span>${mode === "briefs" ? "<span>This layout is the KPIs tab.</span>" : "<span>Draft only. Not in the app.</span>"}</p>`;
}
