import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import QuestionCard from "../components/drake-check/QuestionCard";
import ReviewCard from "../components/drake-check/ReviewCard";
import { figuresForSlide } from "../components/drake-check/slideFigures";
import "../components/drake-check/drake-check.css";
import {
  AUTO_QUESTIONS,
  QUESTIONS,
  emptyFigures,
  proposeAnswers,
  questionById,
  suggestChoice,
} from "../drakeCheckMath";

const PROTOTYPE_NOTE = "Prototype scores use indicative weights. Real FinTeam Drake Check weights can be plugged in directly.";
const ALLOWED = new Set(["pdf", "xlsx", "xls", "csv"]);
const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;
const AREAS = [
  ["01", "Financial Leverage", "Debt levels and interest burden"],
  ["02", "Operational Leverage", "Fixed costs and capacity to scale"],
  ["03", "Profitability", "Earnings strength and consistency"],
  ["04", "Cash Flow", "Liquidity and working capital"],
  ["05", "Accounting Processes", "Close, classification, and account hygiene"],
];

function extensionOf(name) {
  return String(name || "").split(".").pop().toLowerCase();
}

function typeTag(name) {
  const ext = extensionOf(name);
  if (ext === "pdf") return "PDF";
  if (ext === "csv") return "CSV";
  if (ext === "xlsx" || ext === "xls") return "XLSX";
  return "";
}

function applyLiveAnswers(existing, figures, overrides) {
  const suggested = proposeAnswers(figures);
  const next = { ...existing };
  for (const id of AUTO_QUESTIONS) {
    if (overrides.has(id)) continue;
    const choice = suggested[id]?.choice || "";
    if (choice) next[id] = choice;
    else delete next[id];
  }
  if (!overrides.has("q7")) {
    const choice = suggestChoice("q7", figures);
    if (choice) next.q7 = choice;
    else delete next.q7;
  }
  return next;
}

export default function DrakeCheckLite() {
  const { user } = useAuth();
  const fileRef = useRef(null);
  const [phase, setPhase] = useState("start");
  const [prefillReady, setPrefillReady] = useState(false);
  const [figures, setFigures] = useState(emptyFigures);
  const [answers, setAnswers] = useState({});
  const [overrides, setOverrides] = useState(() => new Set());
  const [warnings, setWarnings] = useState([]);
  const [uploaded, setUploaded] = useState([]);
  const [entity, setEntity] = useState("");
  const [periodLabel, setPeriodLabel] = useState("");
  const [selected, setSelected] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [toast, setToast] = useState("");
  const [queue, setQueue] = useState(QUESTIONS.map((question) => question.id));
  const [cursor, setCursor] = useState(0);
  const [backPhase, setBackPhase] = useState("start");
  const [modes, setModes] = useState({});
  const [score, setScore] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user?.drakeCheckEnabled) return undefined;
    let stop = false;
    api.drakeCheckStatus()
      .then((data) => {
        if (!stop) setPrefillReady(Boolean(data.prefillAvailable));
      })
      .catch(() => {
        if (!stop) setPrefillReady(false);
      });
    return () => { stop = true; };
  }, [user?.drakeCheckEnabled]);

  const question = questionById(queue[cursor]);

  if (!user?.drakeCheckEnabled) {
    return <p className="text-mute">That page was not found.</p>;
  }

  function resetAll() {
    setPhase("start");
    setFigures(emptyFigures());
    setAnswers({});
    setOverrides(new Set());
    setWarnings([]);
    setUploaded([]);
    setEntity("");
    setPeriodLabel("");
    setSelected([]);
    setQueue(QUESTIONS.map((item) => item.id));
    setCursor(0);
    setBackPhase("start");
    setModes({});
    setScore(null);
    setError("");
    setToast("");
  }

  function openReview(payload) {
    const nextFigures = {
      ...emptyFigures(),
      ...(payload.figures || {}),
      sources: payload.sources || payload.figures?.sources || {},
      notes: [],
    };
    const proposed = payload.proposals || payload.proposed || {};
    const seeded = {};
    for (const [id, item] of Object.entries(proposed)) {
      if (id === "q1" || !item?.choice) continue;
      seeded[id] = item.choice;
    }
    setFigures(nextFigures);
    setAnswers(seeded);
    setOverrides(new Set());
    setWarnings(payload.warnings || []);
    setUploaded(payload.files || []);
    setEntity(payload.entity || payload.figures?.entityName || "");
    setPeriodLabel(payload.periodLabel || payload.figures?.periodLabel || "");
    setModes({});
    setPhase("review");
    setError("");
    setToast("");
  }

  function openPicker() {
    fileRef.current?.click();
  }

  function addFiles(list) {
    const incoming = [...list];
    if (!incoming.length) return;
    const rejected = incoming.some((file) => !ALLOWED.has(extensionOf(file.name)));
    const oversized = incoming.some((file) => ALLOWED.has(extensionOf(file.name)) && file.size > MAX_BYTES);
    const good = incoming.filter((file) => ALLOWED.has(extensionOf(file.name)) && file.size <= MAX_BYTES);
    const room = Math.max(0, MAX_FILES - selected.length);
    if (rejected) setError("Only PDF, Excel, or CSV files.");
    else if (oversized) setError("Each file must be under 10 MB.");
    else if (good.length > room) setError("Upload up to 5 files.");
    else setError("");
    setSelected((current) => [...current, ...good.slice(0, Math.max(0, MAX_FILES - current.length))]);
    setToast("");
  }

  async function prefill() {
    setBusy(true);
    setError("");
    try {
      openReview(await api.drakeCheckPrefill());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function uploadSelected() {
    if (!selected.length) {
      openPicker();
      return;
    }
    setBusy(true);
    setError("");
    try {
      openReview(await api.drakeCheckUpload(selected));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startEstimates() {
    setFigures(emptyFigures());
    setAnswers({});
    setOverrides(new Set());
    setWarnings([]);
    setUploaded([]);
    setQueue(QUESTIONS.map((item) => item.id));
    setCursor(0);
    setBackPhase("start");
    setModes({});
    setScore(null);
    setError("");
    setToast("");
    setPhase("quiz");
  }

  function continueRemaining() {
    const nextAnswers = applyLiveAnswers(answers, figures, overrides);
    setAnswers(nextAnswers);
    const nextQueue = QUESTIONS.filter((item) => !nextAnswers[item.id]).map((item) => item.id);
    if (!nextQueue.length) {
      finish(nextAnswers);
      return;
    }
    setQueue(nextQueue);
    setCursor(0);
    setBackPhase("review");
    setPhase("quiz");
  }

  function slideFigures(id) {
    const item = questionById(id);
    if (phase !== "quiz" || !item?.quantitative) return figures;
    return figuresForSlide(figures, item.block);
  }

  function onFigure(key, value) {
    const next = { ...figures, [key]: value };
    setFigures(next);
    setAnswers((existing) => {
      const updated = applyLiveAnswers(existing, next, overrides);
      if (phase === "quiz" && question?.quantitative && !overrides.has(question.id)) {
        const choice = suggestChoice(question.id, figuresForSlide(next, question.block));
        if (choice) updated[question.id] = choice;
        else delete updated[question.id];
      }
      return updated;
    });
  }

  function choose(id, choice) {
    const suggested = suggestChoice(id, slideFigures(id));
    setAnswers((current) => ({ ...current, [id]: choice }));
    setOverrides((current) => {
      const next = new Set(current);
      if (choice && choice === suggested) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function useCalculated(id) {
    const choice = suggestChoice(id, slideFigures(id));
    setOverrides((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
    setAnswers((current) => {
      const next = { ...current };
      if (choice) next[id] = choice;
      else delete next[id];
      return next;
    });
  }

  async function finish(nextAnswers) {
    setBusy(true);
    setError("");
    try {
      const result = await api.drakeCheckScore({ answers: nextAnswers, figures });
      setScore(result);
      setPhase("results");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function onNext() {
    if (!question) return;
    if (cursor < queue.length - 1) {
      setCursor(cursor + 1);
      return;
    }
    finish(answers);
  }

  function onBack() {
    if (cursor > 0) {
      setCursor(cursor - 1);
      return;
    }
    setPhase(backPhase);
  }

  function modeFor(item) {
    if (modes[item.id]) return modes[item.id];
    if (item.quantitative && answers[item.id] && !overrides.has(item.id)) return "numbers";
    return "estimate";
  }

  function onZoneKey(event) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openPicker();
    }
  }

  return (
    <div className="dcl">
      <input
        ref={fileRef}
        className="file-input"
        type="file"
        multiple
        accept=".pdf,.xlsx,.xls,.csv"
        onChange={(event) => {
          addFiles(event.target.files || []);
          event.target.value = "";
        }}
      />
      {phase === "start" ? (
        <article className="card start-card">
          <p className="kicker-green">The 5-minute Drake Check</p>
          <h2>How healthy are your business finances, really?</h2>
          <p className="help">Answer 18 quick questions — or upload your financials to skip 10 of them.</p>
          <button type="button" className="cta-start" disabled={busy} onClick={startEstimates}>
            Start my check
            <span className="cta-sub">~5 minutes · quick estimates or exact numbers</span>
          </button>
          <div className="orline-rule">or save time with your numbers</div>
          <div
            className={`upload-zone${dragOver ? " drag" : ""}`}
            role="button"
            tabIndex={0}
            onClick={openPicker}
            onKeyDown={onZoneKey}
            onDragEnter={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              addFiles(event.dataTransfer.files || []);
            }}
          >
            <div className="cloud" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24">
                <path d="M7 18h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6-1.5A3.5 3.5 0 0 0 7 18z" fill="none" stroke="currentColor" strokeWidth="1.7" />
                <path d="M12 16V10M9.5 12.5 12 10l2.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h3>Drop your management report here</h3>
            <p>Balance Sheet, Profit &amp; Loss, and AR aging.</p>
            <p>PDF, Excel, or CSV — one file or a few.</p>
            {selected.length ? (
              <div className="chips">
                {selected.map((file, index) => (
                  <span className="chip" key={`${file.name}-${index}`}>
                    <span>{file.name}</span>
                    <i>{typeTag(file.name)}</i>
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelected((current) => current.filter((_, item) => item !== index));
                      }}
                      onKeyDown={(event) => event.stopPropagation()}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          {error ? <p className="form-error">{error}</p> : null}
          <div className="orline-rule">or connect a ledger</div>
          <div className="connects">
            <button type="button" onClick={() => setToast("Coming soon — upload a report or pre-fill from Purple Hat for now.")}>Connect Xero</button>
            <button type="button" onClick={() => setToast("Coming soon — upload a report or pre-fill from Purple Hat for now.")}>Connect QuickBooks</button>
          </div>
          {toast ? <p className="toast" role="status">{toast}</p> : null}
          <button type="button" className="cta-slate" disabled={busy} onClick={uploadSelected}>
            {busy ? <><span className="spin" aria-hidden="true" />Reading your numbers…</> : "Upload and pre-fill my check"}
          </button>
          {prefillReady ? (
            <p className="ghost-link">
              or <button type="button" disabled={busy} onClick={prefill}>pre-fill from Purple Hat (December 2026)</button>
            </p>
          ) : null}
          <ul className="sections-mini">
            {AREAS.map(([number, title, detail]) => (
              <li key={number}>
                <span className="n">{number}</span>
                <div>
                  <h4>{title}</h4>
                  <p>{detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </article>
      ) : null}
      {phase === "review" ? (
        <ReviewCard
          figures={figures}
          answers={answers}
          overrides={overrides}
          warnings={warnings}
          files={uploaded}
          entity={entity}
          periodLabel={periodLabel}
          onFigure={onFigure}
          onChoice={choose}
          onUseCalculated={useCalculated}
          onBack={() => setPhase("start")}
          onContinue={continueRemaining}
        />
      ) : null}
      {phase === "quiz" && question ? (
        <QuestionCard
          question={question}
          figures={figures}
          answer={answers[question.id] || ""}
          mode={modeFor(question)}
          overridden={overrides.has(question.id)}
          error={error}
          onMode={(mode) => setModes((current) => ({ ...current, [question.id]: mode }))}
          onAnswer={(choice) => choose(question.id, choice)}
          onFigure={onFigure}
          onUseCalculated={() => useCalculated(question.id)}
          onBack={onBack}
          onNext={onNext}
          nextLabel={cursor === queue.length - 1 ? (busy ? "Scoring…" : "See the summary") : "Next"}
        />
      ) : null}
      {phase === "results" && score ? (
        <article className="card">
          <p className="kicker-green">Drake Score Prototype Summary</p>
          <h2 className="q" style={{ fontSize: 36 }}>{score.overall == null ? "—" : score.overall}</h2>
          <p className="help">Overall score, an equal average of the five areas. Question 1 is not scored. “Not sure” is left out of each average.</p>
          {error ? <p className="form-error">{error}</p> : null}
          <div className="score-list">
            {(score.areas || []).map((area) => (
              <div key={area.id}>
                <div className="score-row">
                  <span>{area.label}</span>
                  <span>{area.score == null ? "—" : area.score}</span>
                </div>
                <div className="bar"><i style={{ width: `${area.score || 0}%` }} /></div>
              </div>
            ))}
          </div>
          <div style={{ display: "grid", gap: 6, marginTop: 16 }}>
            {Object.values(score.ratios || {}).map((ratio) => (
              <p key={ratio.label} style={{ margin: 0 }}><strong>{ratio.label}:</strong> {ratio.display}</p>
            ))}
          </div>
          <p className="help">{score.notes?.[0] || PROTOTYPE_NOTE}</p>
          <div className="result-actions">
            <button
              type="button"
              className="cta-start"
              style={{ width: "auto", padding: "12px 18px" }}
              onClick={() => {
                setQueue(QUESTIONS.map((item) => item.id));
                setCursor(0);
                setBackPhase("results");
                setError("");
                setPhase("quiz");
              }}
            >
              Review Answers
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => {
                if (window.confirm("Clear this Drake Check and start again?")) resetAll();
              }}
            >
              Start Over
            </button>
          </div>
        </article>
      ) : null}
    </div>
  );
}
