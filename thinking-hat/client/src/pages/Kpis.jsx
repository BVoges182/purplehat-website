import { useEffect, useState } from "react";
import { api } from "../api";
import KpiReport from "../components/KpiReport";
import { Alert } from "../components/ui";
import { packFromReport } from "../kpiBriefs";

export default function Kpis() {
  const [pack, setPack] = useState(null);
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
      .then((report) => {
        if (!stop) setPack(report ? packFromReport(report) : null);
      })
      .catch((err) => {
        if (!stop) setError(err.message || "Could not load the Key Ratios.");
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
  if (!pack) return <p>No management report is on file yet.</p>;
  return <KpiReport pack={pack} />;
}
