import { useState } from "react";
import { api } from "../api";
import { Alert, Button, Card, Field, PageIntro, inputClass } from "../components/ui";

function money(value) {
  if (value == null || Number.isNaN(Number(value))) return "–";
  const amount = Math.round(Number(value));
  const body = Math.abs(amount).toLocaleString("en-US");
  return amount < 0 ? `(${body})` : body;
}

function errorLinesOf(error) {
  const errors = error?.data?.errors;
  if (Array.isArray(errors) && errors.length) return errors;
  return [error?.message || "The file could not be read."];
}

function UploadSection({ title, lede, onPreview, onSave, templatePath, templateName, templateLabel, facts }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [versionName, setVersionName] = useState("");
  const [error, setError] = useState("");
  const [errorLines, setErrorLines] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function previewFile(event) {
    event.preventDefault();
    setError("");
    setErrorLines([]);
    setMessage("");
    setPreview(null);
    if (!file) {
      setError("Choose an Excel .xlsx file.");
      return;
    }
    setBusy(true);
    try {
      const data = await onPreview(file);
      setPreview(data);
      setVersionName(data.versionName || "");
    } catch (err) {
      setErrorLines(errorLinesOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    setError("");
    setErrorLines([]);
    setMessage("");
    if (!file) {
      setError("Choose an Excel .xlsx file.");
      return;
    }
    setBusy(true);
    try {
      const saved = await onSave(file, versionName);
      setMessage(saved.message || (saved.unchanged ? "Nothing was changed." : "Saved."));
    } catch (err) {
      setErrorLines(errorLinesOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function downloadTemplate() {
    setError("");
    try {
      await api.downloadPlanning(templatePath, templateName);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-heading">{title}</h2>
          <p className="mt-1 max-w-2xl text-sm text-mute">{lede}</p>
        </div>
        <Button type="button" variant="secondary" onClick={downloadTemplate}>{templateLabel}</Button>
      </div>
      <form className="mt-4 space-y-3" onSubmit={previewFile}>
        <Field label="Excel file">
          <input
            className={inputClass}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(event) => {
              setFile(event.target.files?.[0] || null);
              setPreview(null);
              setMessage("");
              setError("");
              setErrorLines([]);
            }}
          />
        </Field>
        <Button type="submit" variant="navy" disabled={busy}>Preview upload</Button>
      </form>
      {error ? <div className="mt-4"><Alert>{error}</Alert></div> : null}
      {errorLines.map((line, index) => (
        <div className="mt-2" key={`${index}-${line}`}>
          <Alert>{line}</Alert>
        </div>
      ))}
      {message ? <p className="mt-4 text-sm text-ink">{message}</p> : null}
      {preview ? (
        <form className="mt-4 space-y-3" onSubmit={save}>
          <div className="grid gap-2 sm:grid-cols-2">
            {facts(preview).map((fact) => (
              <p key={fact.label} className="text-sm text-ink">
                <span className="text-mute">{fact.label}</span> {fact.value}
              </p>
            ))}
          </div>
          {preview.lines?.length ? (
            <div className="max-h-64 overflow-auto rounded-xl border border-hairline">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface text-mute">
                  <tr>
                    <th className="px-3 py-2 font-medium">Line</th>
                    <th className="px-3 py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.lines.map((line) => (
                    <tr key={line.key} className="border-t border-hairline">
                      <td className="px-3 py-1.5">{line.label}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{money(line.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <Field label="Version name">
            <input className={inputClass} value={versionName} onChange={(event) => setVersionName(event.target.value)} />
          </Field>
          <p className="text-sm text-mute">Saving keeps the previous version. Actuals in the file are not written.</p>
          <Button type="submit" variant="navy" disabled={busy}>Save as new version</Button>
        </form>
      ) : null}
    </Card>
  );
}

const budgetFacts = (preview) => [
  ["Report month", preview.reportMonth || "–"],
  ["December net revenue", money(preview.totals?.monthNetRevenue)],
  ["December net income", money(preview.totals?.monthNetIncome)],
  ["December budget net income", money(preview.totals?.monthBudgetNetIncome)],
  ["FY2026 net revenue", money(preview.totals?.fyNetRevenue)],
  ["FY2026 net income", money(preview.totals?.fyNetIncome)],
].map(([label, value]) => ({ label, value }));

const cashFacts = (preview) => [
  ["Opening cash", money(preview.totals?.openingCash)],
  ["13-week base low", money(preview.totals?.baseLow)],
  ["Downside low", money(preview.totals?.downsideLow)],
  ["Upside low", money(preview.totals?.upsideLow)],
  ["Monthly low", `${money(preview.totals?.monthlyLow)} ${preview.totals?.monthlyLowPeriod || ""}`.trim()],
  ["December 2027 closing", money(preview.totals?.decemberClosing)],
].map(([label, value]) => ({ label, value }));

export default function AdminPlanning() {
  return (
    <div className="space-y-4">
      <PageIntro
        title="Budgets & cash"
        lede="Upload a Google Sheets or Excel workbook. Only the Inputs blocks are read, and each save is a new version."
      />
      <UploadSection
        title="Upload budget"
        lede="Required: report month, budget version name, and January to December amounts for each line. RAG thresholds, commentary, and the reforecast are optional. Actuals stay with Xero and QuickBooks."
        onPreview={api.previewPlanningBudget}
        onSave={api.savePlanningBudget}
        templatePath="/api/admin/planning/budget/template"
        templateName="PurpleHatDemo_Budget_template.xlsx"
        templateLabel="Download blank budget template"
        facts={budgetFacts}
      />
      <UploadSection
        title="Upload cash flow forecast"
        lede="Required: weekly receipts and payments, scenario factors, opening receivables and payables, and the monthly bridge. Opening cash must agree to the balance sheet, and each period must roll from the one before it."
        onPreview={api.previewPlanningCash}
        onSave={api.savePlanningCash}
        templatePath="/api/admin/planning/cash/template"
        templateName="PurpleHatDemo_Cashflow_template.xlsx"
        templateLabel="Download blank cash forecast template"
        facts={cashFacts}
      />
    </div>
  );
}
