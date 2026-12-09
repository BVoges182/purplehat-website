function roundHalfAway(value, digits) {
  const factor = 10 ** digits;
  const scaled = value * factor;
  const sign = scaled < 0 ? -1 : 1;
  return (sign * Math.round(Math.abs(scaled))) / factor;
}

export function formatValuation(value, format, zeroDash) {
  if (value == null || value === "") return " - ";
  if (typeof value === "string") return value;
  const n = Number(value);
  if (!Number.isFinite(n)) return " - ";
  if ((format === "money" || format === "money2") && n === 0 && zeroDash) return "-";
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
  if (format === "int") return String(roundHalfAway(n, 0));
  if (format === "money" || format === "money2") {
    const digits = format === "money2" ? 2 : 0;
    const rounded = roundHalfAway(n, digits);
    const body = `$${Math.abs(rounded).toLocaleString("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })}`;
    return rounded < 0 ? `(${body})` : body;
  }
  const digits = format === "number2" ? 2 : format === "number1" ? 1 : 0;
  return roundHalfAway(n, digits).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function valuationSection(valuation, key) {
  return (valuation?.sections || []).find((section) => section.key === key) || null;
}

export function valuationRow(valuation, key, label) {
  const section = valuationSection(valuation, key);
  return section?.rows.find((row) => row.label === label) || null;
}

function columnOf(row) {
  if (!row) return null;
  for (const key of ["low", "base", "high"]) {
    if (row.values?.[key] != null && row.values[key] !== "") return key;
  }
  return null;
}

function showCell(row, column, audit) {
  if (!row || !column) return " - ";
  if (audit) audit.push({ section: row.section, label: row.label, column, value: row.values[column] });
  return formatValuation(row.values[column], row.formats?.[column], row.zeroDash?.[column]);
}

function showFilled(row, audit) {
  return showCell(row, columnOf(row), audit);
}

function line(row, audit) {
  if (!row) return null;
  return {
    label: row.label,
    amount: showFilled(row, audit),
    source: row.source || "",
    emphasis: Boolean(row.emphasis),
    note: row.note || "",
  };
}

function scenarioCells(row, audit) {
  return ["low", "base", "high"].map((column) => showCell(row, column, audit));
}

function noteMatching(notes, pattern) {
  return (notes || []).find((note) => pattern.test(note)) || "";
}

function sourceList(notes) {
  const items = [];
  let current = null;
  for (const note of notes || []) {
    if (/^https?:\/\//i.test(note)) {
      if (current) current.hrefs.push(note);
      else items.push({ text: note, hrefs: [note] });
      continue;
    }
    current = { text: note, hrefs: [] };
    items.push(current);
  }
  return items;
}

export function buildValuationView(valuation) {
  if (!valuation?.sections?.length) return null;
  const audit = [];
  const summary = valuationSection(valuation, "summary");
  const methods = [];
  for (const row of summary?.rows || []) {
    if (row.label === "Full range, low") break;
    methods.push({
      name: row.label,
      low: showCell(row, "low", audit),
      base: showCell(row, "base", audit),
      high: showCell(row, "high", audit),
      lowValue: row.values.low,
      highValue: row.values.high,
      emphasis: Boolean(row.emphasis),
    });
  }

  const rangeLow = valuationRow(valuation, "summary", "Full range, low");
  const rangeHigh = valuationRow(valuation, "summary", "Full range, high");
  const spare = valuationRow(valuation, "summary", "Spare cash");
  const suggested = valuationRow(valuation, "summary", "Suggested operating value");
  const equity = valuationRow(valuation, "summary", "Suggested equity value");
  const buffer = valuationRow(valuation, "summary", "Cash buffer");
  const sde = valuationRow(valuation, "earnings", "Seller's discretionary earnings");
  const cash = valuationRow(valuation, "linked", "Cash");
  const plain = valuationSection(valuation, "plain")?.notes || [];
  const scaleMax = typeof rangeHigh?.values?.high === "number"
    ? rangeHigh.values.high
    : Math.max(0, ...methods.map((method) => Number(method.highValue) || 0));
  const suggestedValue = suggested?.values?.base;
  const markerAt = scaleMax > 0 && typeof suggestedValue === "number"
    ? (suggestedValue / scaleMax) * 100
    : null;

  const suggestedText = showFilled(suggested, audit);
  const rangeLowText = showFilled(rangeLow, audit);
  const rangeHighText = showFilled(rangeHigh, audit);
  const spareText = showFilled(spare, audit);
  const equityText = showFilled(equity, audit);
  const bufferText = showFilled(buffer, audit);
  const cashText = showFilled(cash, audit);
  const sdeText = showFilled(sde, audit);

  const inputs = valuationSection(valuation, "inputs");
  const statedMultiple = valuationRow(valuation, "inputs", "Stated earnings multiple");
  const researchMultiple = valuationRow(valuation, "inputs", "SDE multiple, research range");
  const discount = valuationRow(valuation, "inputs", "Discount rate");
  const growth = valuationRow(valuation, "inputs", "Near-term growth, years 1 to 5");
  const terminal = valuationRow(valuation, "inputs", "Terminal growth");

  const bridgeLabels = [
    ["linked", "Cash paid for equipment"],
    ["linked", "Depreciation"],
    ["capex", "Maintenance capex"],
    ["capex", "Growth capex"],
    ["capex", "Capex, maintenance plus growth"],
    ["capex", "Increase in gross equipment"],
  ];
  const flowLabels = [
    ["fcf", "Operating cash flow"],
    ["fcf", "Cash paid for equipment"],
    ["fcf", "Free cash flow"],
    ["fcf", "Maintenance capex"],
    ["fcf", "Owner-earnings cash flow"],
    ["fcf", "Working capital invested"],
  ];

  const earningsName = {
    "Net income": "Net income",
    EBIT: "EBIT",
    EBITDA: "EBITDA",
    SDE: "Seller's discretionary earnings",
  };
  function measureRows(sectionKey) {
    return (valuationSection(valuation, sectionKey)?.rows || []).map((row) => {
      const earnings = valuationRow(valuation, "earnings", earningsName[row.label] || row.label);
      return {
        label: row.label,
        earnings: showFilled(earnings, audit),
        cells: scenarioCells(row, audit),
        source: row.source || "",
        emphasis: Boolean(row.emphasis) || row.label === "SDE" || row.label === "EBITDA",
      };
    });
  }

  const earningsRows = (valuationSection(valuation, "earnings")?.rows || []).map((row) => line(row, audit)).filter(Boolean);
  const wages = valuationRow(valuation, "linked", "Wages");
  const drawings = valuationRow(valuation, "linked", "Member drawings, cash paid");

  return {
    audit,
    suggested: {
      text: suggestedText,
      note: suggested?.note || "",
    },
    snapshot: [
      ["Full range", `${rangeLowText} - ${rangeHighText}`],
      ["Spare cash", spareText],
      ["Equity value", equityText],
      ["SDE", sdeText],
    ],
    things: [
      {
        title: `About ${suggestedText} for the business`,
        body: noteMatching(plain, /suggested operating value/i) || suggested?.note || "",
      },
      {
        title: `The full set runs from ${rangeLowText} to ${rangeHighText}`,
        body: noteMatching(plain, /sits under the multiples/i),
      },
      {
        title: `Equity value is ${equityText}`,
        body: [
          noteMatching(plain, /no debt/i),
          `Cash is ${cashText}. The cash buffer is ${bufferText}. Spare cash is ${spareText}.`,
        ].filter(Boolean).join(" "),
      },
    ],
    methods,
    scaleMax,
    markerAt,
    plain,
    cash: {
      assumption: (valuationSection(valuation, "capex")?.notes || []).join(" "),
      bridge: bridgeLabels.map(([key, label]) => line(valuationRow(valuation, key, label), audit)).filter(Boolean),
      flow: flowLabels.map(([key, label]) => line(valuationRow(valuation, key, label), audit)).filter(Boolean),
      scenarios: [
        { label: "Discount rate", cells: scenarioCells(discount, audit), source: discount?.source || "" },
        { label: "Near-term growth", cells: scenarioCells(growth, audit), source: growth?.source || "" },
        { label: "Terminal growth", cells: scenarioCells(terminal, audit), source: terminal?.source || "" },
        {
          label: "DCF, free cash flow",
          cells: scenarioCells(valuationRow(valuation, "dcf", "DCF value"), audit),
          source: "Calc",
          emphasis: true,
        },
        {
          label: "DCF, owner earnings",
          cells: scenarioCells(valuationRow(valuation, "dcf-owner", "DCF value"), audit),
          source: "Calc",
          emphasis: true,
        },
      ],
    },
    multiples: {
      lede: [
        wages ? `Wages of ${showFilled(wages, audit)} are not split between the owner and staff.` : "",
        drawings ? `Drawings of ${showFilled(drawings, audit)} are distributions, so they are not in SDE.` : "",
        valuationRow(valuation, "earnings", "Owner wage add-back")?.note || "",
      ].filter(Boolean).join(" "),
      build: earningsRows,
      stated: {
        headers: statedMultiple ? scenarioCells(statedMultiple, audit) : ["Low", "Base", "High"],
        rows: measureRows("stated"),
        note: (valuationSection(valuation, "stated")?.notes || []).join(" "),
      },
      research: {
        headers: researchMultiple ? scenarioCells(researchMultiple, audit) : ["Low", "Base", "High"],
        rows: measureRows("research"),
        note: (valuationSection(valuation, "research")?.notes || []).join(" "),
      },
      sources: sourceList(inputs?.notes || []),
    },
  };
}
