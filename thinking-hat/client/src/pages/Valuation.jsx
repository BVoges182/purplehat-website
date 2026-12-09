import { useEffect, useState } from "react";
import { api } from "../api";
import ValuationReport from "../components/ValuationReport";
import { Alert } from "../components/ui";

export default function Valuation() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stop = false;
    api.reports()
      .then(async (payload) => {
        const latest = payload.reports?.[0];
        if (!latest) return null;
        const detail = await api.report(latest.month);
        return detail.report;
      })
      .then((loaded) => {
        if (!stop) setReport(loaded || null);
      })
      .catch((err) => {
        if (!stop) setError(err.message || "Could not load the Valuation.");
      })
      .finally(() => {
        if (!stop) setReady(true);
      });
    return () => {
      stop = true;
    };
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!ready) return <p className="text-mute">Loading…</p>;
  if (!report) return <p>No management report is on file yet.</p>;
  return <ValuationReport report={report} />;
}
