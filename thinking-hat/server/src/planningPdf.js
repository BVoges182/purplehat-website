import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import { budgetPack, cashMonthPack, cashWeekPack, loadPlanning, variancePack } from "./planning.js";

const fontDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "fonts");
const logoPath = path.resolve(fontDir, "..", "..", "..", "docs", "budget-cash-refs", "pdf-mockups", "src", "logo_ph.png");

const NAVY = "#1F3864";
const SKY = "#CCEEFF";
const RULE = "#D5D8DE";
const HAIR = "#E7EAEE";
const INK = NAVY;
const TXT = "#4A4F57";
const MUTED = "#8F9BB1";
const ROWALT = "#F4F6F8";
const RED = "#C0392B";
const GREEN = "#1E7B45";
const AMBER = "#D98E04";
const WHITE = "#FFFFFF";
const KPI_BG = ["#E8E8E8", "#F0F0F0", "#F5F5F5", "#FAFAFA"];
const COMPANY = "PurpleHat Demo, LLC";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const BVA_ORDER = [
  ["sec", "Revenue"],
  ["in", "online_product_sales"],
  ["in", "shipping_income"],
  ["in", "returns_and_refunds"],
  ["sub", "net_revenue"],
  ["sec", "Cost of goods sold"],
  ["in", "product_purchases"],
  ["in", "fulfilment_and_courier"],
  ["in", "payment_processing_fees"],
  ["in", "packaging"],
  ["sub", "cogs"],
  ["sub", "gross_profit"],
  ["sec", "Operating expenses"],
  ["in", "marketing"],
  ["in", "software"],
  ["in", "wages"],
  ["in", "warehouse_rent"],
  ["in", "insurance"],
  ["in", "office"],
  ["sub", "opex"],
  ["net", "net_income"],
];

const RAG = { red: RED, amber: AMBER, green: GREEN };

function registerFonts(doc) {
  doc.registerFont("Body", path.join(fontDir, "Barlow-Regular.ttf"));
  doc.registerFont("BodySemi", path.join(fontDir, "Barlow-SemiBold.ttf"));
  doc.registerFont("Condensed", path.join(fontDir, "BarlowCondensed-Bold.ttf"));
}

function round0(value) {
  return Math.round(Number(value) || 0);
}

function money(value, dashZero = false) {
  const n = round0(value);
  if (n === 0 && dashZero) return "–";
  const body = Math.abs(n).toLocaleString("en-US");
  return n < 0 ? `(${body})` : body;
}

function dollars(value) {
  const n = round0(value);
  const body = Math.abs(n).toLocaleString("en-US");
  return n < 0 ? `($${body})` : `$${body}`;
}

function percent(value, digits = 1) {
  const n = Number(value) || 0;
  const body = `${(Math.abs(n) * 100).toFixed(digits)}%`;
  return n < 0 ? `(${body})` : body;
}

function signedColor(value) {
  const n = round0(value);
  if (n < 0) return RED;
  if (n > 0) return GREEN;
  return INK;
}

function isoStamp(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatIso(iso) {
  if (!iso) return "–";
  const [year, month, day] = String(iso).slice(0, 10).split("-");
  if (!year || !month || !day) return "–";
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
}

function generatedLabel(date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function cell(text, color = INK, extra = {}) {
  return { text: String(text), color, ...extra };
}

function renderPdf(drawPages, info) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false, compress: false, margin: 0, info });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    try {
      registerFonts(doc);
      drawPages(doc);
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

function addPage(doc, layout) {
  doc.addPage({ size: "A4", layout, margin: 0 });
  return { x: 34, width: doc.page.width - 68 };
}

function trackedText(doc, text, x, y, { font, size, color, tracking = 1.2, align, width }) {
  doc.font(font).fontSize(size).fillColor(color);
  const chars = [...String(text)];
  const widths = chars.map((char) => doc.widthOfString(char));
  const total = widths.reduce((sum, value) => sum + value, 0) + tracking * Math.max(chars.length - 1, 0);
  let cursor = align === "right" && width ? x + width - total : x;
  chars.forEach((char, index) => {
    doc.text(char, cursor, y, { lineBreak: false });
    cursor += widths[index] + tracking;
  });
}

function drawLogo(doc, x, y, height) {
  if (!fs.existsSync(logoPath)) return 0;
  doc.image(logoPath, x, y, { height });
  return height;
}

function drawHeader(doc, { cover = false, kicker = "", period = "", right = "", generated = "" }) {
  const x = 34;
  const width = doc.page.width - 68;
  const top = 26;
  if (cover) {
    const logoH = 46;
    drawLogo(doc, x, top, logoH);
    const textX = x + 54;
    trackedText(doc, "PURPLE HAT", textX, top + 10, { font: "BodySemi", size: 8, color: NAVY, tracking: 1.5 });
    doc.fillColor(TXT).font("Body").fontSize(8).text("Thinking Hat", textX, top + 22, { lineBreak: false });
    trackedText(doc, String(kicker).toUpperCase(), x, top + 10, { font: "BodySemi", size: 8, color: NAVY, tracking: 1.3, align: "right", width });
    doc.fillColor(TXT).font("Body").fontSize(7.5).text(`Generated ${generated} · USD`, x, top + 24, { width, align: "right", lineBreak: false });
    const titleY = top + logoH + 8;
    doc.fillColor(NAVY).font("Condensed").fontSize(22).text(COMPANY, x, titleY, { width, lineBreak: false });
    doc.fillColor(NAVY).font("Body").fontSize(9).text(period, x, titleY + 26, { width, lineBreak: false });
    const rule = titleY + 42;
    doc.moveTo(x, rule).lineTo(x + width, rule).lineWidth(1.3).strokeColor(NAVY).stroke();
    return rule + 10;
  }
  const logoH = 20;
  drawLogo(doc, x, top, logoH);
  doc.fillColor(NAVY).font("Condensed").fontSize(12).text(COMPANY, x + 26, top + 4, { lineBreak: false });
  doc.fillColor(TXT).font("Body").fontSize(8).text(right || period, x, top + 5, { width, align: "right", lineBreak: false });
  const rule = top + logoH + 8;
  doc.moveTo(x, rule).lineTo(x + width, rule).lineWidth(0.7).strokeColor(RULE).stroke();
  return rule + 12;
}

function drawFooter(doc, left, page, pages) {
  const x = 34;
  const width = doc.page.width - 68;
  const y = doc.page.height - 28;
  if (left) {
    doc.fillColor(MUTED).font("Body").fontSize(7).text(left, x, y - 12, { width, lineBreak: false });
  }
  doc.moveTo(x, y).lineTo(x + width, y).lineWidth(0.6).strokeColor(RULE).stroke();
  doc.fillColor(NAVY).font("BodySemi").fontSize(7).text("Purple Hat", x, y + 5, { lineBreak: false });
  const brandWidth = doc.widthOfString("Purple Hat");
  doc.fillColor(MUTED).font("Body").fontSize(7).text("·", x + brandWidth + 4, y + 5, { lineBreak: false });
  doc.fillColor(TXT).text(COMPANY, x + brandWidth + 12, y + 5, { lineBreak: false });
  doc.fillColor(TXT).text(`${page} / ${pages}`, x, y + 5, { width, align: "right", lineBreak: false });
}

function drawCardTitle(doc, y, title, note) {
  doc.fillColor(NAVY).font("Condensed").fontSize(14).text(title, 34, y, { width: doc.page.width - 68, lineBreak: false });
  if (note) {
    doc.fillColor(TXT).font("Body").fontSize(7.5).text(note, 34, y + 16, { width: doc.page.width - 68, lineBreak: false });
    return y + 30;
  }
  return y + 18;
}

function drawKpis(doc, y, cards) {
  const x0 = 34;
  const width = (doc.page.width - 68) / cards.length;
  const height = 62;
  cards.forEach((card, index) => {
    const x = x0 + index * width;
    doc.rect(x, y, width, height).fill(KPI_BG[index] || KPI_BG[3]);
    const pad = 8;
    doc.fillColor(TXT).font("Body").fontSize(6.3).text(String(card.label || "").toUpperCase(), x + pad, y + 6, { width: width - pad * 2, lineBreak: false });
    doc.fillColor(card.valueColor || NAVY).font("Condensed").fontSize(16).text(card.value, x + pad, y + 16, { width: width - pad * 2, lineBreak: false });
    if (card.detail) doc.fillColor(TXT).font("Body").fontSize(6.6).text(card.detail, x + pad, y + 36, { width: width - pad * 2, lineBreak: false });
    if (card.note) doc.fillColor(card.noteColor || TXT).font("Body").fontSize(6.6).text(card.note, x + pad, y + 46, { width: width - pad * 2, lineBreak: false });
  });
  return y + height + 10;
}

function drawCallout(doc, text, x, y, width) {
  doc.font("Body").fontSize(8);
  const height = doc.heightOfString(text, { width: width - 16 }) + 10;
  doc.rect(x, y, width, height).fill(ROWALT);
  doc.rect(x, y, 2.2, height).fill(NAVY);
  doc.fillColor(NAVY).font("Body").fontSize(8).text(text, x + 8, y + 5, { width: width - 16 });
  return y + height;
}

function drawTable(doc, y, { x = 34, width, columns, rows, fontSize = 7.4, rowHeight = 13, headerHeight = 16 }) {
  let cursor = y;
  let headX = x;
  for (const column of columns) {
    const label = String(column.text || "").toUpperCase();
    const textY = column.sub ? cursor + 0.5 : cursor + 2.4;
    doc.fillColor(NAVY).font("BodySemi").fontSize(Math.max(5.5, fontSize - 0.6));
    doc.text(label, headX + 2, textY, {
      width: column.width - 4,
      align: column.align || "right",
      lineBreak: false,
      height: headerHeight,
    });
    if (column.sub) {
      doc.fillColor(MUTED).font("Body").fontSize(Math.max(5.1, fontSize - 1.3)).text(column.sub, headX + 2, textY + 7.2, {
        width: column.width - 4,
        align: column.align || "right",
        lineBreak: false,
      });
    }
    headX += column.width;
  }
  doc.moveTo(x, cursor + headerHeight).lineTo(x + width, cursor + headerHeight).lineWidth(1.1).strokeColor(RULE).stroke();
  cursor += headerHeight;
  for (const row of rows) {
    const height = row.height || rowHeight;
    if (row.kind === "sec") {
      doc.fillColor(NAVY).font("Condensed").fontSize(Math.max(7.2, fontSize + 0.2)).text(String(row.label || ""), x + 4, cursor + 1.2, {
        width: width - 8,
        lineBreak: false,
        height,
      });
    } else {
      if (row.kind === "sub" || row.kind === "net") doc.rect(x, cursor, width, height).fill(SKY);
      doc.save();
      if (row.kind === "sub" || row.kind === "net") {
        doc.moveTo(x, cursor).lineTo(x + width, cursor).lineWidth(0.9).strokeColor(NAVY).stroke();
        if (row.kind === "net") doc.moveTo(x, cursor + height).lineTo(x + width, cursor + height).stroke();
      } else {
        doc.moveTo(x, cursor + height).lineTo(x + width, cursor + height).lineWidth(0.35).strokeColor(HAIR).stroke();
      }
      doc.restore();
      let cellX = x;
      row.cells.forEach((item, index) => {
        const column = columns[index];
        if (item?.dot) {
          doc.circle(cellX + column.width / 2, cursor + height / 2, 2.6).fill(RAG[item.dot] || MUTED);
        } else if (item) {
          const color = item.color || (row.kind === "memo" ? TXT : NAVY);
          const pad = index === 0 && row.indent ? 12 : 3;
          const strong = item.bold || row.kind === "sub" || row.kind === "net";
          doc.fillColor(color).font(strong ? "Condensed" : "Body").fontSize(strong ? fontSize + 0.3 : fontSize);
          doc.text(item.text, cellX + pad, cursor + 2.1, {
            width: column.width - pad - 3,
            align: index === 0 ? "left" : (column.align || "right"),
            lineBreak: false,
            height,
          });
        }
        cellX += column.width;
      });
    }
    cursor += height;
  }
  return cursor;
}

function drawWrapped(doc, text, x, y, width, { font = "Body", size = 8, color = INK } = {}) {
  doc.font(font).fontSize(size).fillColor(color);
  const height = doc.heightOfString(text, { width });
  doc.text(text, x, y, { width });
  return y + height;
}

function niceTicks(lo, hi, count = 5) {
  const span = Math.max(hi - lo, 1);
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((multiple) => multiple * mag).find((value) => value >= raw - 1e-9);
  const start = Math.floor((lo + 1e-8) / step) * step;
  const ticks = [];
  for (let value = start; value <= hi + step * 0.01 + 1e-6; value += step) ticks.push(Math.round(value));
  return ticks;
}

function chartScale(values, { minimum, bars = false } = {}) {
  const series = values.map((value) => Number(value) || 0);
  const all = series.concat(minimum == null ? [] : [minimum]);
  let lo = Math.min(...all, ...(bars ? [0] : []));
  let hi = Math.max(...all);
  const pad = (hi - lo) * 0.08;
  if (bars) lo = Math.min(lo, 0);
  else lo -= pad;
  hi += pad;
  const ticks = niceTicks(lo, hi);
  return { series, ticks, lo: Math.min(ticks[0], lo), hi: Math.max(ticks[ticks.length - 1], hi) };
}

function drawChartFrame(doc, x, y, width, height, { lo, hi, ticks }) {
  const plotTop = 14;
  const plotBottom = 16;
  const plotX = x + 42;
  const plotRight = 58;
  const plotW = width - 42 - plotRight;
  const plotH = height - plotTop - plotBottom;
  const yOf = (value) => y + plotTop + ((hi - value) / (hi - lo)) * plotH;
  for (const value of ticks) {
    const line = yOf(value);
    doc.moveTo(plotX, line).lineTo(plotX + plotW, line).lineWidth(0.4).strokeColor(HAIR).stroke();
    doc.fillColor(TXT).font("Body").fontSize(6).text(money(value), x, line - 3, { width: 36, align: "right", lineBreak: false });
  }
  return { plotX, plotW, plotH, plotTop, yOf };
}

function drawMinimum(doc, plotX, plotW, yOf, minimum) {
  if (minimum == null) return;
  const line = yOf(minimum);
  doc.save();
  doc.moveTo(plotX, line).lineTo(plotX + plotW, line).dash(3, { space: 2 }).lineWidth(0.9).strokeColor(RED).stroke();
  doc.restore();
  doc.fillColor(RED).font("BodySemi").fontSize(6).text("Minimum cash", plotX + plotW + 4, line - 8, { lineBreak: false });
  doc.text(money(minimum), plotX + plotW + 4, line + 1, { lineBreak: false });
}

function drawBars(doc, x, y, width, height, { labels, values, minimum }) {
  const { series, lo, hi, ticks } = chartScale(values, { minimum, bars: true });
  const { plotX, plotW, plotH, plotTop, yOf } = drawChartFrame(doc, x, y, width, height, { lo, hi, ticks });
  const slot = plotW / series.length;
  const bar = slot * 0.56;
  series.forEach((value, index) => {
    const center = plotX + (index + 0.5) * slot;
    const top = yOf(Math.max(value, 0));
    const bottom = yOf(Math.min(value, 0));
    const color = minimum != null && value < minimum ? RED : NAVY;
    doc.rect(center - bar / 2, top, bar, Math.max(bottom - top, 0.6)).fill(color);
    doc.fillColor(NAVY).font("Body").fontSize(5.4).text(money(value), center - slot / 2, Math.max(y + 1, top - 7), { width: slot, align: "center", lineBreak: false });
    doc.fillColor(TXT).font("Body").fontSize(5.2).text(labels[index], center - slot / 2, y + plotTop + plotH + 2, { width: slot, align: "center", lineBreak: false });
  });
  drawMinimum(doc, plotX, plotW, yOf, minimum);
  return y + height;
}

function drawLines(doc, x, y, width, height, { labels, series, minimum }) {
  const all = series.flatMap((item) => item.values);
  const { lo, hi, ticks } = chartScale(all, { minimum, bars: false });
  const { plotX, plotW, plotH, plotTop, yOf } = drawChartFrame(doc, x, y, width, height, { lo, hi, ticks });
  const xOf = (index) => plotX + (index + 0.5) * (plotW / labels.length);
  drawMinimum(doc, plotX, plotW, yOf, minimum);
  for (const item of series) {
    doc.save();
    if (item.dash) doc.dash(3, { space: 2 });
    doc.lineWidth(1.4).strokeColor(item.color);
    item.values.forEach((value, index) => {
      const px = xOf(index);
      const py = yOf(value);
      if (index === 0) doc.moveTo(px, py);
      else doc.lineTo(px, py);
    });
    doc.stroke();
    doc.restore();
    item.values.forEach((value, index) => {
      doc.circle(xOf(index), yOf(value), 1.7).fill(item.color);
    });
  }
  labels.forEach((label, index) => {
    doc.fillColor(TXT).font("Body").fontSize(5.4).text(label, xOf(index) - 18, y + plotTop + plotH + 2, { width: 36, align: "center", lineBreak: false });
  });
  return y + height;
}

function byKey(rows) {
  return Object.fromEntries(rows.map((row) => [row.key, row]));
}



function bvaColumns(width) {
  const account = Math.round(width * 0.36);
  const rest = (width - account) / 5;
  return [
    { text: "Account", sub: " ", width: account, align: "left" },
    { text: "Actual", sub: "$", width: rest, align: "right" },
    { text: "Budget", sub: "$", width: rest, align: "right" },
    { text: "Variance", sub: "$", width: rest, align: "right" },
    { text: "Variance", sub: "%", width: rest, align: "right" },
    { text: "Flag", sub: " ", width: width - account - rest * 4, align: "center" },
  ];
}

function bvaRows(rows) {
  const map = byKey(rows);
  return BVA_ORDER.map(([kind, key]) => {
    if (kind === "sec") return { kind, label: key };
    const row = map[key];
    const tone = signedColor(row.varUsd);
    return {
      kind: kind === "in" ? "line" : kind,
      indent: kind === "in",
      cells: [
        cell(row.label, kind === "in" ? INK : NAVY),
        cell(money(row.actual)),
        cell(money(row.budget)),
        cell(money(row.varUsd), tone),
        cell(row.varPct == null ? "–" : percent(row.varPct), tone),
        { dot: row.rag },
      ],
    };
  });
}

function kpiVariance(actual, budget, label) {
  const gap = round0(actual) - round0(budget);
  return {
    label,
    value: label === "Gross margin" ? `${(actual * 100).toFixed(1)}%` : dollars(actual),
    detail: label === "Gross margin" ? `Budget ${(budget * 100).toFixed(1)}%` : `Budget ${dollars(budget)}`,
    note: label === "Gross margin"
      ? `${((actual - budget) * 100).toFixed(1)} pts vs budget`
      : `${money(gap)} · ${budget ? percent(gap / Math.abs(budget)) : "–"} vs budget`,
    noteColor: label === "Gross margin"
      ? (actual < budget ? RED : actual > budget ? GREEN : INK)
      : signedColor(gap),
  };
}

function versionWho(name, iso) {
  if (name && iso) return `${name} · ${formatIso(iso)}`;
  if (iso) return formatIso(iso);
  return "–";
}

function driverRows(drivers) {
  const prior = drivers.fy2026Actual;
  const rows = [
    ["Revenue growth", "–", `${drivers.revenueGrowthPct}%`],
    ["Seasonality", "Jul–Dec 2026 actual curve", "Jul–Dec 2026 actual curve"],
    ["Gross margin", `${prior.grossMarginPct}%`, `${prior.grossMarginPct}%`],
    ["Marketing % of revenue", `${prior.marketingPctOfRevenue}%`, `${drivers.marketingPctOfRevenue}%`],
    ["Target ROAS", "–", `${Number(drivers.targetROAS).toFixed(1)}×`],
    ["Wages, monthly", "–", dollars(drivers.wagesMonthly)],
    ["Wages, Oct–Dec", "–", dollars(drivers.wagesMonthlyOctDec)],
    ["Returns % of sales", "–", `${drivers.returnsPctOfSales}%`],
    ["Product cost % of sales", "–", `${drivers.productCostPctOfSales}%`],
    ["Fulfilment % of sales", "–", `${drivers.fulfilmentPctOfSales}%`],
    ["Card fees % of sales", "–", `${drivers.cardFeesPctOfSales}%`],
    ["Packaging % of sales", "–", `${drivers.packagingPctOfSales}%`],
    ["Shipping income % of sales", "–", `${drivers.shippingIncomePctOfSales}%`],
    ["FY2026 net revenue", dollars(prior.netRevenue), "–"],
    ["FY2026 net income", dollars(prior.netIncome), "–"],
  ];
  return rows.map(([label, left, right]) => ({
    kind: "line",
    cells: [cell(label), cell(left), cell(right)],
  }));
}

function budgetPages(generated, commentaryOverride) {
  const planning = loadPlanning("purple-hat-demo");
  const variance = variancePack();
  const budget = budgetPack();
  const commentary = commentaryOverride?.paragraphs
    ? {
      paragraphs: commentaryOverride.paragraphs,
      lineReasons: commentaryOverride.lineReasons || {},
      status: commentaryOverride.status || "draft",
    }
    : planning.commentary;
  const v1 = planning.budget2027.versions.find((version) => version.id === "fy2027-v1");
  const rf = planning.budget2027.versions.find((version) => version.id === "fy2027-q1-rf");
  const fy2026 = planning.budget2026.versions[0];
  const stamp = generatedLabel(generated);
  const today = isoStamp(generated);

  function pageBva(page, slice, period, tag) {
    return (doc) => {
      addPage(doc, "portrait");
      const periodLine = tag === "Month"
        ? "Budget versus actual · December 2026 · FY2026 v2"
        : "Budget versus actual · Year to date · FY2026 v2";
      let y = drawHeader(doc, {
        cover: page === 1,
        kicker: "Budget report",
        period: periodLine,
        right: periodLine,
        generated: stamp,
      });
      const accountLines = slice.rows.filter((row) => row.rowType === "input");
      const redLines = slice.kpis.redLines || [];
      const amber = accountLines.filter((row) => row.rag === "amber").length;
      const green = accountLines.filter((row) => row.rag === "green").length;
      const marginActual = slice.kpis.grossMargin.actual;
      const marginBudget = slice.kpis.grossMargin.budget;
      y = drawKpis(doc, y, [
        kpiVariance(slice.kpis.netRevenue.actual, slice.kpis.netRevenue.budget, "Net revenue"),
        kpiVariance(marginActual, marginBudget, "Gross margin"),
        kpiVariance(slice.kpis.netIncome.actual, slice.kpis.netIncome.budget, "Net income"),
        {
          label: "Lines flagged red",
          value: String(redLines.length),
          valueColor: redLines.length ? RED : NAVY,
          detail: `of ${accountLines.length} account lines`,
          note: `${amber} amber · ${green} green`,
          noteColor: TXT,
        },
      ]);
      y = drawCardTitle(doc, y, period, `${COMPANY} · Budget versus actual · USD`);
      y = drawTable(doc, y, {
        width: doc.page.width - 68,
        columns: bvaColumns(doc.page.width - 68),
        rows: bvaRows(slice.rows),
        fontSize: 8,
        rowHeight: 14.2,
        headerHeight: 20,
      });
      y += 4;
      doc.fillColor(TXT).font("Body").fontSize(7).text("Variance: positive is favourable. Revenue and profit = actual − budget; costs = budget − actual. Flag:", 34, y, { lineBreak: false });
      const legend = [
        [GREEN, "within threshold"],
        [AMBER, "watch"],
        [RED, "red (over 5% and over $1,000 adverse)."],
      ];
      let legendX = 34 + doc.widthOfString("Variance: positive is favourable. Revenue and profit = actual − budget; costs = budget − actual. Flag:") + 6;
      for (const [color, label] of legend) {
        doc.circle(legendX + 3, y + 3, 2.4).fill(color);
        doc.fillColor(TXT).font("Body").fontSize(7).text(label, legendX + 8, y, { lineBreak: false });
        legendX += 8 + doc.widthOfString(label) + 8;
      }
      const reasons = Object.entries(commentary.lineReasons || {}).filter(([, text]) => String(text || "").trim());
      if (tag === "Month" && reasons.length) {
        const labels = byKey(slice.rows);
        const note = reasons.map(([key, text]) => `${labels[key]?.label || key} — ${text}`).join(" ");
        drawCallout(doc, `Reason noted: ${note}`, 34, y + 16, doc.page.width - 68);
      }
      drawFooter(doc, "Actuals agreed to the master P&L · Budget version fy2026-v2", page, 5);
    };
  }

  function pageCommentary(page) {
    return (doc) => {
      addPage(doc, "portrait");
      let y = drawHeader(doc, {
        right: "Commentary and review trail · December 2026 · FY2026 v2",
        generated: stamp,
      });
      y = drawCardTitle(doc, y, "Variance commentary", `${COMPANY} · ${commentary.status === "approved" ? "Approved" : "Draft"} · December 2026`);
      for (const paragraph of commentary.paragraphs) {
        y = drawWrapped(doc, paragraph.heading.toUpperCase(), 34, y, doc.page.width - 68, { font: "BodySemi", size: 8, color: NAVY });
        y = drawWrapped(doc, paragraph.text, 34, y + 1, doc.page.width - 68, { size: 8.2 }) + 6;
      }
      const left = 34;
      const gap = 16;
      const col = (doc.page.width - 68 - gap) / 2;
      y += 2;
      drawCardTitle(doc, y, "Review trail");
      doc.fillColor(NAVY); // card title uses absolute x
      const trail = [
        [`FY2026 v2 budget approved`, `${formatIso(fy2026.approvedAt)} · locked · preparer and reviewer not recorded`, false],
        [`FY2027 v1 prepared — ${v1.preparedBy}`, formatIso(v1.preparedAt), false],
        [`FY2027 v1 reviewed — ${v1.reviewedBy}`, formatIso(v1.reviewedAt), false],
        ["Budget-versus-actual report exported", `${stamp} · December 2026 · budget fy2026-v2`, false],
        [`FY2027 v1 approved — ${v1.approvedBy}`, `${formatIso(v1.approvedAt)} · recorded as approved${v1.approvedAt > today ? ", dated after this report" : ""}`, v1.approvedAt > today],
        [`FY2027 Q1 reforecast prepared — ${rf.preparedBy}`, `${formatIso(rf.preparedAt)} · draft, not yet reviewed or approved`, true],
        ["Commentary", "Draft text from the export · author and reviewer not recorded", true],
      ];
      let ty = y + 16;
      for (const [title, detail, pending] of trail) {
        doc.circle(left + 3, ty + 4, 2.4).lineWidth(1).fillAndStroke(pending ? WHITE : NAVY, pending ? AMBER : NAVY);
        doc.fillColor(NAVY).font("BodySemi").fontSize(8).text(title, left + 12, ty, { width: col - 16, lineBreak: false });
        doc.fillColor(MUTED).font("Body").fontSize(7).text(detail, left + 12, ty + 11, { width: col - 16 });
        ty += 28;
      }
      const rx = left + col + gap;
      doc.fillColor(NAVY).font("Condensed").fontSize(11).text("FLAG THRESHOLDS", rx, y, { lineBreak: false });
      const thresholds = variance.thresholds;
      drawTable(doc, y + 16, {
        x: rx,
        width: col,
        fontSize: 7.5,
        rowHeight: 16,
        columns: [
          { text: "Flag rule", width: col * 0.62, align: "left" },
          { text: "Setting", width: col * 0.38, align: "right" },
        ],
        rows: [
          { kind: "line", cells: [cell("Green when variance is at or under"), cell(`${thresholds.green.maxAbsPct}% or under ${dollars(thresholds.green.orAbsAmountBelow)}`)] },
          { kind: "line", cells: [cell("Amber up to"), cell(`${thresholds.amber.maxAbsPct}%`)] },
          { kind: "line", cells: [cell("Red above"), cell(`${thresholds.red.minAbsPct}% and over ${dollars(thresholds.red.andAbsAmountAbove)}`)] },
          { kind: "line", cells: [cell("Favourable variance is green"), cell(thresholds.favourableIsGreen ? "yes" : "no")] },
        ],
      });
      drawFooter(doc, "Review trail from the Versions sheet and export metadata; no extra approvals have been inferred", page, 5);
    };
  }

  function pageSetup(page) {
    return (doc) => {
      addPage(doc, "landscape");
      let y = drawHeader(doc, {
        right: "Setup and approval · FY2027 budget v1 by month",
        generated: stamp,
      });
      const fy = v1.fyTotal;
      const growth = fy.net_revenue / budget.drivers.fy2026Actual.netRevenue - 1;
      y = drawKpis(doc, y, [
        {
          label: "FY2027 net revenue",
          value: dollars(fy.net_revenue),
          detail: `FY2026 actual ${dollars(budget.drivers.fy2026Actual.netRevenue)}`,
          note: `${growth >= 0 ? "+" : ""}${(growth * 100).toFixed(1)}%`,
          noteColor: GREEN,
        },
        {
          label: "Gross margin",
          value: `${(fy.gross_profit / fy.net_revenue * 100).toFixed(1)}%`,
          detail: `Driver ${budget.drivers.fy2026Actual.grossMarginPct}%`,
          note: "Seasonality: Jul–Dec 2026 actual curve",
          noteColor: MUTED,
        },
        {
          label: "Net income",
          value: dollars(fy.net_income),
          detail: `FY2026 actual ${dollars(budget.drivers.fy2026Actual.netIncome)}`,
          note: `+${money(fy.net_income - budget.drivers.fy2026Actual.netIncome)}`,
          noteColor: GREEN,
        },
        {
          label: "Version status",
          value: "FY2027 v1",
          detail: v1.locked ? "Approved · locked" : v1.status,
          note: v1.approvedBy || "",
          noteColor: MUTED,
        },
      ]);
      y = drawCardTitle(doc, y, "FY2027 budget v1", `${COMPANY} · Monthly budget by line · USD`);
      const periods = planning.budget2027.periods;
      const account = 118;
      const width = doc.page.width - 68;
      const col = (width - account) / 13;
      const columns = [
        { text: "Account", width: account, align: "left" },
        ...periods.map((period) => ({ text: MONTHS[Number(period.slice(5)) - 1], width: col, align: "right" })),
        { text: "FY 2027", width: width - account - col * 12, align: "right" },
      ];
      const rows = BVA_ORDER.map(([kind, key]) => {
        if (kind === "sec") return { kind, label: key, height: 11 };
        const values = periods.map((period) => v1.monthly[period][key]);
        return {
          kind: kind === "in" ? "line" : kind,
          indent: kind === "in",
          height: 11.2,
          cells: [
            cell(byKey(planning.budget2027.lines.map((line) => ({ key: line.key, label: line.label })))[key]?.label || key),
            ...values.map((value) => cell(money(value))),
            cell(money(v1.fyTotal[key]), NAVY, { bold: true }),
          ],
        };
      });
      drawTable(doc, y, { width, columns, rows, fontSize: 6.3, rowHeight: 11.2, headerHeight: 14 });
      drawFooter(doc, "FY2027 budget workbook · version fy2027-v1", page, 5);
    };
  }

  function pageVersions(page) {
    return (doc) => {
      addPage(doc, "landscape");
      let y = drawHeader(doc, {
        right: "Setup and approval · versions, drivers and Q1 reforecast",
        generated: stamp,
      });
      y = drawCardTitle(doc, y, "Versions and approval status");
      const width = doc.page.width - 68;
      const widths = [130, 70, 52, 150, 160, width - 562];
      y = drawTable(doc, y, {
        width,
        fontSize: 7,
        rowHeight: 16,
        columns: ["Version", "Status", "Locked", "Prepared", "Reviewed", "Approved"].map((text, index) => ({
          text,
          width: widths[index],
          align: index === 0 ? "left" : "left",
        })),
        rows: [fy2026, v1, rf].map((version) => ({
          kind: "line",
          cells: [
            cell(version.label, NAVY, { bold: true }),
            cell(version.status),
            cell(version.locked ? "yes" : "no"),
            cell(versionWho(version.preparedBy, version.preparedAt)),
            cell(versionWho(version.reviewedBy, version.reviewedAt)),
            cell(versionWho(version.approvedBy, version.approvedAt)),
          ],
        })),
      });
      const gap = 14;
      const col = (width - gap) / 2;
      const block = y + 10;
      doc.fillColor(NAVY).font("Condensed").fontSize(11).text("BUDGET DRIVERS", 34, block, { lineBreak: false });
      doc.text("Q1 REFORECAST VS V1", 34 + col + gap, block, { lineBreak: false });
      drawTable(doc, block + 14, {
        width: col,
        fontSize: 6.6,
        rowHeight: 11,
        headerHeight: 13,
        columns: [
          { text: "Driver", width: col * 0.42, align: "left" },
          { text: "FY2026", width: col * 0.3, align: "right" },
          { text: "FY2027", width: col * 0.28, align: "right" },
        ],
        rows: driverRows(budget.drivers),
      });
      const keys = [
        ["Total net revenue", "net_revenue"],
        ["Gross profit", "gross_profit"],
        ["Total operating expenses", "opex"],
        ["Net income", "net_income"],
      ];
      const qRows = keys.map(([label, key]) => {
        const deltas = [0, 1, 2].map((index) => rf.monthly[planning.budget2027.periods[index]][key] - v1.monthly[planning.budget2027.periods[index]][key]);
        const q1 = [0, 1, 2].reduce((sum, index) => sum + v1.monthly[planning.budget2027.periods[index]][key], 0);
        const q2 = [0, 1, 2].reduce((sum, index) => sum + rf.monthly[planning.budget2027.periods[index]][key], 0);
        const change = q2 - q1;
        return {
          kind: key === "net_income" ? "net" : "line",
          cells: [
            cell(label),
            ...deltas.map((value) => cell(money(value, true), signedColor(value))),
            cell(money(q1)),
            cell(money(q2)),
            cell(money(change, true), signedColor(change)),
          ],
        };
      });
      const qWidth = col;
      const qAccount = 92;
      const qJan = 40;
      const qRf = 78;
      const qChange = 46;
      const qMid = (qWidth - qAccount - qJan * 2 - qRf - qChange) / 2;
      const qEnd = drawTable(doc, block + 14, {
        x: 34 + col + gap,
        width: qWidth,
        fontSize: 6.4,
        rowHeight: 13,
        headerHeight: 16,
        columns: [
          { text: "Line", width: qAccount, align: "left" },
          { text: "Jan", width: qJan },
          { text: "Feb", width: qJan },
          { text: "Mar", width: qMid },
          { text: "Q1 v1", width: qMid },
          { text: "Q1 reforecast", width: qRf },
          { text: "Change", width: qChange },
        ],
        rows: qRows,
      });
      const fyChange = rf.fyTotal.net_income - v1.fyTotal.net_income;
      drawWrapped(
        doc,
        `April–December are unchanged from v1, so the full-year net income change is the same as Q1: ${money(fyChange)}. The reforecast is a draft: it is not locked and has no reviewer or approver yet. ${rf.note || ""}`,
        34 + col + gap,
        qEnd + 5,
        col,
        { size: 6.5, color: MUTED },
      );
      drawFooter(doc, `Note: the FY2027 v1 approval is recorded as ${formatIso(v1.approvedAt)} and the Q1 reforecast as prepared on ${formatIso(rf.preparedAt)}, both after this report was generated (${stamp}). They are shown as recorded in the source workbook.`, page, 5);
    };
  }

  return [
    pageBva(1, variance.month, "December 2026 · FY2026 v2", "Month"),
    pageBva(2, variance.ytd, "Year to date · January–December 2026 · FY2026 v2", "Year to date"),
    pageCommentary(3),
    pageSetup(4),
    pageVersions(5),
  ];
}

function sum(values) {
  return values.reduce((total, value) => total + round0(value), 0);
}

function cashPages(generated) {
  const week = cashWeekPack("purple-hat-demo", "base");
  const month = cashMonthPack();
  const planning = loadPlanning("purple-hat-demo");
  const stamp = generatedLabel(generated);
  const minimum = week.minimumCash;
  const base = week.positions.base;
  const closings = base.weeks.map((item) => item.closing);
  const low = base.low;

  function weekColumns(width, last = "Total") {
    const account = 132;
    const count = last ? 14 : 13;
    const col = (width - account) / count;
    const columns = [
      { text: "Account", width: account, align: "left" },
      ...week.weekStarts.map((start, index) => ({
        text: `Wk ${index + 1}`,
        sub: formatIso(start).replace(/ 2027$/, ""),
        width: col,
        align: "right",
      })),
    ];
    if (last) columns.push({ text: last, width: width - account - col * 13, align: "right" });
    return columns;
  }

  function moneyCells(label, values, { kind = "line", indent = false, total = sum(values), dash = true, neg = false } = {}) {
    return {
      kind,
      indent,
      cells: [
        cell(label),
        ...values.map((value) => cell(money(value, dash), neg && round0(value) < 0 ? RED : undefined)),
        ...(total == null ? [] : [cell(money(total, dash), neg && round0(total) < 0 ? RED : NAVY, { bold: true })]),
      ],
    };
  }

  function pageWeek(page) {
    return (doc) => {
      addPage(doc, "landscape");
      let y = drawHeader(doc, {
        cover: true,
        kicker: "Cash flow forecast",
        period: "13-week direct forecast · 4 Jan – 29 Mar 2027 · base case",
        generated: stamp,
      });
      const last = closings[closings.length - 1];
      y = drawKpis(doc, y, [
        { label: "Opening bank", value: dollars(week.openingCash), detail: "31 Dec 2026" },
        { label: "Closing bank, week 13", value: dollars(last), detail: `w/c ${formatIso(week.weekStarts[12]).replace(/ 2027$/, "")} · net ${money(sum(base.weeks.map((item) => item.net)))}` },
        { label: "Lowest closing bank", value: dollars(low.amount), detail: `Week ${low.week} (w/c ${formatIso(low.start).replace(/ 2027$/, "")}) · base case` },
        {
          label: "Lowest headroom",
          value: dollars(low.headroom),
          valueColor: low.headroom < 0 ? RED : GREEN,
          detail: `above the ${dollars(minimum)} minimum cash`,
        },
      ]);
      y = drawCardTitle(doc, y, "13-week direct cash forecast", `${COMPANY} · Weeks start on the Monday shown · USD · payments shown as positive amounts`);
      const receipts = week.lines.filter((line) => line.direction === "receipt");
      const payments = week.lines.filter((line) => line.direction === "payment");
      const receiptWeekly = week.weekStarts.map((_, index) => sum(receipts.map((line) => line.weekly[index])));
      const paymentWeekly = week.weekStarts.map((_, index) => sum(payments.map((line) => line.weekly[index])));
      const rows = [
        { kind: "sec", label: "Receipts" },
        ...receipts.map((line) => moneyCells(line.label, line.weekly, { indent: true })),
        moneyCells("Total receipts", receiptWeekly, { kind: "sub" }),
        { kind: "sec", label: "Payments" },
        ...payments.map((line) => moneyCells(line.label, line.weekly, { indent: true })),
        moneyCells("Total payments", paymentWeekly, { kind: "sub" }),
        moneyCells("Net cash flow", base.weeks.map((item) => item.net), { kind: "sub", dash: false, neg: true, total: sum(base.weeks.map((item) => item.net)) }),
        moneyCells("Opening bank", base.weeks.map((item) => item.opening), { dash: false, total: base.weeks[0].opening }),
        moneyCells("Closing bank", closings, { kind: "net", dash: false, total: last }),
        moneyCells("Headroom vs $50,000 minimum", closings.map((value) => value - minimum), { kind: "memo", dash: false, neg: true, total: last - minimum }),
      ];
      drawTable(doc, y, {
        width: doc.page.width - 68,
        columns: weekColumns(doc.page.width - 68),
        rows,
        fontSize: 6.1,
        rowHeight: 10.4,
        headerHeight: 20,
      });
      drawFooter(doc, "13-week direct cash forecast · opens 31 Dec 2026 · version base", page, 6);
    };
  }

  function pageChart(page) {
    return (doc) => {
      addPage(doc, "landscape");
      let y = drawHeader(doc, {
        right: "13-week forecast · base case",
        generated: stamp,
      });
      y = drawCardTitle(doc, y, "Closing bank by week", `${COMPANY} · 13-week closing cash and headroom vs minimum · base case · USD`);
      const labels = week.weekStarts.map((start, index) => `Wk ${index + 1} · ${formatIso(start).replace(/ 20\d\d$/, "")}`);
      y = drawBars(doc, 34, y, doc.page.width - 68, 210, { labels, values: closings, minimum });
      y += 8;
      const head = closings.map((value) => value - minimum);
      drawTable(doc, y, {
        width: doc.page.width - 68,
        columns: weekColumns(doc.page.width - 68, ""),
        rows: [
          moneyCells("Closing bank", closings, { kind: "net", dash: false, total: null }),
          moneyCells("Headroom vs $50,000 minimum", head, { kind: "sub", dash: false, neg: true, total: null }),
        ],
        fontSize: 6.2,
        rowHeight: 12,
        headerHeight: 20,
      });
      const summit = week.lines.find((line) => line.key === "summit");
      drawWrapped(
        doc,
        `Closing bank stays ${low.amount >= minimum ? "above" : "below"} the ${dollars(minimum)} minimum in the base case. The tightest week is week ${low.week} (w/c ${formatIso(low.start)}), with ${dollars(low.amount)} in the bank. Week 10 includes the Summit Supplies balance of ${dollars(summit?.weekly?.[9] || 0)}. Bars are closing bank. The dashed line is the minimum. A bar is red when closing bank is below the minimum.`,
        34,
        doc.page.height - 78,
        doc.page.width - 68,
        { size: 7.4, color: INK },
      );
      drawFooter(doc, `Minimum cash ${dollars(minimum)} · base case`, page, 6);
    };
  }

  function pageScenarios(page) {
    return (doc) => {
      addPage(doc, "landscape");
      let y = drawHeader(doc, {
        right: "13-week scenarios · base, downside and upside",
        generated: stamp,
      });
      y = drawCardTitle(doc, y, "Closing bank by scenario", `${COMPANY} · 13-week scenarios · base, downside and upside · USD`);
      const order = ["base", "downside", "upside"];
      const colors = { base: NAVY, downside: AMBER, upside: GREEN };
      const legend = [
        ["Base", colors.base, false],
        ["Downside", colors.downside, false],
        ["Upside", colors.upside, false],
        ["Minimum cash", RED, true],
      ];
      let legendX = 34;
      for (const [label, color, dashed] of legend) {
        doc.save();
        if (dashed) doc.dash(2, { space: 1.5 });
        doc.moveTo(legendX, y + 3).lineTo(legendX + 14, y + 3).lineWidth(1.5).strokeColor(color).stroke();
        doc.restore();
        doc.fillColor(INK).font("Body").fontSize(7).text(label, legendX + 17, y - 1, { lineBreak: false });
        legendX += 17 + doc.widthOfString(label) + 14;
      }
      y += 12;
      const labels = week.weekStarts.map((start) => formatIso(start).replace(/ 2027$/, ""));
      y = drawLines(doc, 34, y, doc.page.width - 68, 138, {
        labels,
        minimum,
        series: order.map((key) => ({
          color: colors[key],
          values: week.positions[key].weeks.map((item) => item.closing),
        })),
      });
      const width = doc.page.width - 68;
      const columns = weekColumns(width, "Low point");
      const rows = [
        ...order.map((key) => {
          const values = week.positions[key].weeks.map((item) => item.closing);
          return moneyCells(week.positions[key].label, values, { kind: key === "base" ? "net" : "line", dash: false, total: Math.min(...values) });
        }),
        { kind: "sec", label: "Headroom vs $50,000 minimum" },
        ...order.map((key) => {
          const values = week.positions[key].weeks.map((item) => item.closing - minimum);
          return moneyCells(week.positions[key].label, values, { indent: true, dash: false, neg: true, total: Math.min(...values) });
        }),
      ];
      y = drawTable(doc, y + 6, { width, columns, rows, fontSize: 6, rowHeight: 11, headerHeight: 20 });
      const summary = order.map((key) => {
        const values = week.positions[key].weeks.map((item) => item.closing);
        const amount = Math.min(...values);
        const index = values.indexOf(amount);
        const below = values.filter((value) => value < minimum).length;
        const spec = week.scenarios[key];
        return {
          kind: "line",
          cells: [
            cell(week.positions[key].label, NAVY, { bold: true }),
            cell(Number(spec.cardSalesFactor).toFixed(2)),
            cell(Number(spec.restockFactor).toFixed(2)),
            cell(money(amount)),
            cell(`Wk ${index + 1} · ${formatIso(week.weekStarts[index]).replace(/ 2027$/, "")}`),
            cell(money(amount - minimum), amount < minimum ? RED : GREEN),
            cell(below ? String(below) : "None", below ? RED : INK),
            cell(money(values[values.length - 1])),
          ],
        };
      });
      const parts = [90, 90, 80, 80, 110, 90, 100];
      drawTable(doc, y + 8, {
        width,
        fontSize: 7,
        rowHeight: 13,
        columns: ["Scenario", "Card sales factor", "Restock factor", "Low point", "Week of low point", "Lowest headroom", "Weeks below minimum", "Closing, week 13"].map((text, index) => ({
          text,
          width: index === 7 ? width - parts.reduce((sum, value) => sum + value, 0) : parts[index],
          align: index === 0 ? "left" : "right",
        })),
        rows: summary,
      });
      drawFooter(doc, "Downside and upside use the scenario card-sales and restock factors", page, 6);
    };
  }

  function pageMonth(page) {
    return (doc) => {
      addPage(doc, "landscape");
      let y = drawHeader(doc, {
        right: "FY2027 monthly forecast · budget fy2027-v1",
        generated: stamp,
      });
      y = drawCardTitle(doc, y, "FY2027 monthly cash forecast", `${COMPANY} · Opens with the 31 Dec 2026 bank balance of ${dollars(month.openingCash)} · USD`);
      const rowMap = Object.fromEntries(month.rows.map((row) => [row.key, row]));
      const closing = rowMap.closing.values;
      const opening = rowMap.opening.values;
      const sections = [
        ["sec", "Operating result"],
        ["line", "netRevenue", "Net revenue"],
        ["line", "netIncome", "Net income"],
        ["sec", "Working capital, investing and financing"],
        ["line", "changeReceivables", "(Increase) / decrease in receivables"],
        ["line", "changeInventory", "(Increase) / decrease in inventory"],
        ["line", "changePayables", "Increase / (decrease) in payables"],
        ["line", "capex", "Capital expenditure"],
        ["line", "drawings", "Member drawings"],
      ];
      const width = doc.page.width - 68;
      const account = 168;
      const col = (width - account) / 13;
      const columns = [
        { text: "Account", width: account, align: "left" },
        ...month.periods.map((period) => ({ text: `${MONTHS[Number(period.slice(5)) - 1]} 27`, width: col })),
        { text: "FY 2027", width: width - account - col * 12 },
      ];
      const rows = sections.map(([kind, key, label]) => {
        if (kind === "sec") return { kind, label: key, height: 11 };
        return moneyCells(label, rowMap[key].values, { indent: true, neg: key === "netIncome", height: 11 });
      });
      rows.push(moneyCells("Net cash flow", rowMap.netCashFlow.values, { kind: "sub", dash: false, neg: true }));
      rows.push(moneyCells("Opening bank", opening, { dash: false, total: opening[0] }));
      rows.push(moneyCells("Closing bank", closing, { kind: "net", dash: false, total: closing[closing.length - 1] }));
      rows.push(moneyCells("Headroom vs $50,000 minimum", closing.map((value) => value - minimum), { kind: "memo", dash: false, neg: true, total: closing[closing.length - 1] - minimum }));
      y = drawTable(doc, y, { width, columns, rows, fontSize: 6.2, rowHeight: 11, headerHeight: 14 });
      y = drawCardTitle(doc, y + 6, "Closing bank by month");
      drawBars(doc, 34, y, width, 118, {
        labels: month.periods.map((period) => MONTHS[Number(period.slice(5)) - 1]),
        values: closing,
        minimum,
      });
      const below = closing.map((value, index) => (value < minimum ? MONTHS[index] : null)).filter(Boolean);
      const lowIndex = closing.indexOf(Math.min(...closing));
      const marchInventory = Math.abs(rowMap.changeInventory.values[2] || 0);
      drawWrapped(
        doc,
        `Closing bank is below the ${dollars(minimum)} minimum in ${below[0]}–${below[below.length - 1]} 2027. The low point is ${dollars(closing[lowIndex])} in ${MONTHS[lowIndex]}. December closes at ${dollars(closing[closing.length - 1])}. March includes an inventory movement of ${dollars(marchInventory)}, and April includes ${month.assumptions.capex}.`,
        34,
        doc.page.height - 72,
        width,
        { size: 7, color: MUTED },
      );
      drawFooter(doc, "FY2027 monthly indirect cash forecast · budget version fy2027-v1", page, 6);
    };
  }

  function checks() {
    const actual = planning.cashMonthly.actualClosingCash2026;
    const ar = Object.values(week.arAgingOpening.rows).reduce((total, row) => total + Number(row.current || 0) + Number(row["30"] || 0) + Number(row["60"] || 0) + Number(row["90"] || 0), 0);
    const ap = Object.values(week.apAgingOpening.rows).reduce((total, row) => total + Number(row.current || 0) + Number(row["30"] || 0) + Number(row["60"] || 0) + Number(row["90"] || 0), 0);
    const weeklyOk = base.weeks.every((item, index) => item.opening + item.net === item.closing && (index === 0 || item.opening === base.weeks[index - 1].closing));
    const monthRows = Object.fromEntries(month.rows.map((row) => [row.key, row.values]));
    const monthlyOk = monthRows.opening.every((value, index) => round0(value + monthRows.netCashFlow[index]) === round0(monthRows.closing[index]) && (index === 0 || round0(value) === round0(monthRows.closing[index - 1])));
    const october = ["netIncome", "changeReceivables", "changeInventory", "changePayables", "capex", "drawings"]
      .reduce((total, key) => total + round0(monthRows[key][9]), 0) - round0(monthRows.netCashFlow[9]);
    const items = [
      ["Opening bank vs 31 Dec 2026 cash", week.openingCash, 71970],
      ["Opening bank vs Dec 2026 closing cash", week.openingCash, actual["2026-12"]],
      ["Opening receivables", ar, 12500],
      ["Opening payables", ap, 8400],
      ["Jul 2026 cash", actual["2026-07"], 68190],
      ["Dec 2026 cash", actual["2026-12"], 71970],
      ["13-week opening + net = closing", weeklyOk ? 0 : 1, 0],
      ["Monthly opening + net = closing", monthlyOk ? 0 : 1, 0],
      ["FY net cash flow = Dec closing less Jan opening", sum(monthRows.netCashFlow), monthRows.closing[11] - monthRows.opening[0]],
      ["Monthly December closing", monthRows.closing[11], 68841],
      ["Monthly low point", Math.min(...monthRows.closing), 38092],
      ["October components vs net cash flow", october, 0],
    ];
    return items.map(([name, report, expected, note]) => ({
      name,
      report,
      expected,
      diff: round0(report) - round0(expected),
      note: note || "",
    }));
  }

  function pageTie(page) {
    return (doc) => {
      addPage(doc, "landscape");
      const y = drawHeader(doc, {
        right: "Key risks and tie-out",
        generated: stamp,
      });
      const width = doc.page.width - 68;
      const leftW = width * 0.46;
      const right = 34 + leftW + 16;
      const rightW = width - leftW - 16;
      doc.fillColor(NAVY).font("Condensed").fontSize(11).text("KEY RISKS AND OPPORTUNITIES", 34, y, { lineBreak: false });
      const items = [...(week.risks || []), ...(week.opportunities || [])];
      let ry = y + 16;
      items.forEach((item) => {
        doc.circle(42, ry + 6, 3).fill(RAG[item.tone] || MUTED);
        doc.fillColor(NAVY).font("BodySemi").fontSize(7.5).text(item.title, 52, ry, { width: leftW - 24 });
        const titleHeight = doc.heightOfString(item.title, { width: leftW - 24 });
        doc.fillColor(INK).font("Body").fontSize(7).text(item.detail, 52, ry + titleHeight + 1, { width: leftW - 24 });
        ry += titleHeight + doc.heightOfString(item.detail, { width: leftW - 24 }) + 8;
      });
      doc.fillColor(NAVY).font("Condensed").fontSize(11).text("MONTHLY VS 13-WEEK TIE-OUT", 34, ry + 4, { lineBreak: false });
      drawTable(doc, ry + 18, {
        width: leftW,
        fontSize: 7.2,
        rowHeight: 14,
        columns: [
          { text: "Month end", width: leftW * 0.4, align: "left" },
          { text: "Jan 27", width: leftW * 0.2 },
          { text: "Feb 27", width: leftW * 0.2 },
          { text: "Mar 27", width: leftW * 0.2 },
        ],
        rows: [
          { kind: "line", cells: [cell("Monthly forecast closing"), ...month.tieOut.map((item) => cell(money(item.monthlyClosing)))] },
          { kind: "line", cells: [cell("13-week forecast, month end"), ...month.tieOut.map((item) => cell(money(item.weekForecast)))] },
          { kind: "sub", cells: [cell("Difference (timing)"), ...month.tieOut.map((item) => cell(money(item.difference)))] },
        ],
      });
      doc.fillColor(NAVY).font("Condensed").fontSize(11).text("TIE-OUT CHECKS", right, y, { lineBreak: false });
      const rows = checks().map((item) => ({
        kind: "line",
        height: 15,
        cells: [
          cell(item.name),
          cell(money(item.report)),
          cell(money(item.expected)),
          cell(money(item.diff), item.diff ? AMBER : INK),
          cell(item.diff ? "Difference" : "OK", item.diff ? AMBER : GREEN),
        ],
      }));
      drawTable(doc, y + 16, {
        x: right,
        width: rightW,
        fontSize: 6.4,
        rowHeight: 15,
        columns: [
          { text: "Check", width: rightW * 0.46, align: "left" },
          { text: "Report", width: rightW * 0.14 },
          { text: "Expected", width: rightW * 0.14 },
          { text: "Diff.", width: rightW * 0.12 },
          { text: "Status", width: rightW * 0.14 },
        ],
        rows,
      });
      drawFooter(doc, "Tie-out against the opening balances and the rollforwards", page, 6);
    };
  }

  function pageBasis(page) {
    return (doc) => {
      addPage(doc, "landscape");
      const y = drawHeader(doc, {
        right: "Basis of preparation",
        generated: stamp,
      });
      const width = doc.page.width - 68;
      const leftW = width * 0.58;
      doc.fillColor(NAVY).font("Condensed").fontSize(11).text("13-WEEK TIMING ASSUMPTIONS", 34, y, { lineBreak: false });
      let cursor = y + 16;
      planning.cash13.assumptions.forEach((text, index) => {
        doc.fillColor(NAVY).font("BodySemi").fontSize(8).text(`${index + 1}.`, 34, cursor, { width: 16, lineBreak: false });
        cursor = drawWrapped(doc, text, 52, cursor, leftW - 20, { size: 8 }) + 4;
      });
      const rx = 34 + leftW + 16;
      const rw = width - leftW - 16;
      doc.fillColor(NAVY).font("Condensed").fontSize(11).text("SCENARIO FACTORS", rx, y, { lineBreak: false });
      let tableY = drawTable(doc, y + 16, {
        x: rx,
        width: rw,
        fontSize: 8,
        rowHeight: 14,
        columns: [
          { text: "Scenario", width: rw * 0.4, align: "left" },
          { text: "Card sales factor", width: rw * 0.3 },
          { text: "Restock factor", width: rw * 0.3 },
        ],
        rows: ["base", "downside", "upside"].map((key) => ({
          kind: "line",
          cells: [
            cell(week.positions[key].label),
            cell(Number(week.scenarios[key].cardSalesFactor).toFixed(2)),
            cell(Number(week.scenarios[key].restockFactor).toFixed(2)),
          ],
        })),
      });
      doc.fillColor(NAVY).font("Condensed").fontSize(11).text("MONTHLY FORECAST ASSUMPTIONS", rx, tableY + 10, { lineBreak: false });
      const assumptions = month.assumptions;
      drawTable(doc, tableY + 26, {
        x: rx,
        width: rw,
        fontSize: 7.4,
        rowHeight: 14,
        columns: [
          { text: "Assumption", width: rw * 0.58, align: "left" },
          { text: "Value", width: rw * 0.42, align: "right" },
        ],
        rows: [
          ["Gross margin", `${assumptions.grossMarginPct}%`],
          ["Marketing % of revenue", `${assumptions.marketingPctOfRevenue}%`],
          ["Receivables % of month revenue", `${assumptions.receivablesPctOfMonthRevenue}%`],
          ["Payables % of month revenue", `${assumptions.payablesPctOfMonthRevenue}%`],
          ["Capital expenditure", assumptions.capex],
          ["Drawings, monthly", dollars(assumptions.drawingsMonthly)],
        ].map(([label, value]) => ({ kind: "line", cells: [cell(label), cell(value)] })),
      });
      drawWrapped(
        doc,
        `The opening bank of ${dollars(week.openingCash)} at 31 Dec 2026, July to December 2026 closing cash, and the December receivable and payable ageing by name come from the master workbook.`,
        rx,
        doc.page.height - 62,
        rw,
        { size: 7.4, color: MUTED },
      );
      drawFooter(doc, "Basis of preparation · 13-week forecast (base) and FY2027 monthly forecast (fy2027-v1)", page, 6);
    };
  }

  return [pageWeek(1), pageChart(2), pageScenarios(3), pageMonth(4), pageTie(5), pageBasis(6)];
}

export function renderBudgetReport({ generated = new Date(), commentary } = {}) {
  const pages = budgetPages(generated, commentary);
  return renderPdf((doc) => {
    for (const draw of pages) draw(doc);
  }, {
    Title: "PurpleHat Demo, LLC — Budgets",
    Author: "Purple Hat",
    Subject: "Budget versus actual and FY2027 budget",
  });
}

export function renderCashReport({ generated = new Date() } = {}) {
  const pages = cashPages(generated);
  return renderPdf((doc) => {
    for (const draw of pages) draw(doc);
  }, {
    Title: "PurpleHat Demo, LLC — Cash flow forecast",
    Author: "Purple Hat",
    Subject: "13-week and FY2027 cash forecast",
  });
}
