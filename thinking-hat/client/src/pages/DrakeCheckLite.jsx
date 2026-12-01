import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import QuestionCard from "../components/drake-check/QuestionCard";
import ReviewCard from "../components/drake-check/ReviewCard";
import { canvas, cardStyle, mint, primaryStyle, quietStyle } from "../components/drake-check/theme";
import {
  AUTO_QUESTIONS,
  QUESTIONS,
  REMAINING_QUESTIONS,
  emptyFigures,
  proposeAnswers,
  questionById,
  suggestChoice,
} from "../drakeCheckMath";

const PROTOTYPE_NOTE = "Prototype scores use indicative weights. Real FinTeam Drake Check weights can be plugged in directly.";

function noteFor(question, figures) {
  const notes = figures?.notes || [];
  if (question.id === "q8") return notes.find((note) => /July to December/i.test(note)) || "";
  if (question.id === "q9") return notes.find((note) => /Q3 vs Q4/i.test(note)) || "";
  if (question.id === "q12") return notes.find((note) => /90 days/i.test(note)) || "";
  if (question.id === "q13") return notes.find((note) => /Cash grew/i.test(note)) || "";
  return "";
}

function applyPayload(payload) {
  return {
    figures: { ...emptyFigures(), ...(payload.figures || {}), sources: payload.sources || payload.figures?.sources || {}, notes: payload.notes || payload.figures?.notes || [] },
    proposed: payload.proposed || {},
    warnings: payload.warnings || [],
  };
}

export default function DrakeCheckLite() {
  const { user } = useAuth();
  const [phase, setPhase] = useState("start");
  const [prefillReady, setPrefillReady] = useState(false);
  const [prefillReason, setPrefillReason] = useState("");
  const [figures, setFigures] = useState(emptyFigures);
  const [answers, setAnswers] = useState({});
  const [proposed, setProposed] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [queue, setQueue] = useState(QUESTIONS.map((question) => question.id));
  const [cursor, setCursor] = useState(0);
  const [fromReview, setFromReview] = useState(false);
  const [modes, setModes] = useState({});
  const [score, setScore] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user?.drakeCheckEnabled) return undefined;
    let stop = false;
    api.drakeCheckStatus()
      .then((data) => {
        if (stop) return;
        setPrefillReady(Boolean(data.prefillAvailable));
        if (!data.prefillAvailable) setPrefillReason("December 2026 figures are not on this account yet.");
      })
      .catch(() => {
        if (!stop) setPrefillReason("Pre-fill is not available right now.");
      });
    return () => { stop = true; };
  }, [user?.drakeCheckEnabled]);

  const question = questionById(queue[cursor]);
  const liveProposed = useMemo(() => proposeAnswers(figures), [figures]);

  if (!user?.drakeCheckEnabled) {
    return <p className="text-mute">That page was not found.</p>;
  }

  function resetAll() {
    setPhase("start");
    setFigures(emptyFigures());
    setAnswers({});
    setProposed({});
    setWarnings([]);
    setQueue(QUESTIONS.map((item) => item.id));
    setCursor(0);
    setFromReview(false);
    setModes({});
    setScore(null);
    setError("");
  }

  function openReview(payload) {
    const next = applyPayload(payload);
    setFigures(next.figures);
    setProposed(next.proposed);
    setWarnings(next.warnings);
    const seeded = {};
    for (const [id, item] of Object.entries(next.proposed)) seeded[id] = item.choice;
    setAnswers(seeded);
    setPhase("review");
    setError("");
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

  async function onUpload(event) {
    const files = [...(event.target.files || [])];
    event.target.value = "";
    if (!files.length) return;
    setBusy(true);
    setError("");
    try {
      openReview(await api.drakeCheckUpload(files));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startEstimates() {
    setFigures(emptyFigures());
    setAnswers({});
    setProposed({});
    setWarnings([]);
    setQueue(QUESTIONS.map((item) => item.id));
    setCursor(0);
    setFromReview(false);
    setPhase("quiz");
  }

  function continueRemaining() {
    const nextAnswers = { ...answers };
    for (const id of AUTO_QUESTIONS) {
      if (!nextAnswers[id] && liveProposed[id]?.choice) nextAnswers[id] = liveProposed[id].choice;
    }
    setAnswers(nextAnswers);
    setProposed(liveProposed);
    setQueue(REMAINING_QUESTIONS);
    setCursor(0);
    setFromReview(true);
    setPhase("quiz");
  }

  function updateFigure(key, value) {
    setFigures((current) => {
      const next = { ...current, [key]: value };
      const choice = question ? suggestChoice(question.id, next) : "";
      if (choice && modes[question?.id] !== "estimate") {
        setAnswers((existing) => ({ ...existing, [question.id]: choice }));
      }
      return next;
    });
    if (phase === "review") {
      setFigures((current) => {
        const next = { ...current, [key]: value };
        setProposed(proposeAnswers(next));
        return next;
      });
    }
  }

  function onFigure(key, value) {
    if (phase === "review") {
      setFigures((current) => {
        const next = { ...current, [key]: value };
        const suggested = proposeAnswers(next);
        setProposed(suggested);
        setAnswers((existing) => {
          const updated = { ...existing };
          for (const id of AUTO_QUESTIONS) {
            if (suggested[id]?.choice) updated[id] = suggested[id].choice;
          }
          return updated;
        });
        return next;
      });
      return;
    }
    updateFigure(key, value);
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
    setPhase(fromReview ? "review" : "start");
  }

  const shell = {
    background: canvas,
    color: "#ffffff",
    margin: "-32px -16px",
    padding: "32px 16px 64px",
    minHeight: "70vh",
  };

  return (
    <div style={shell}>
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <p style={{ margin: 0, color: mint, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", fontSize: 13 }}>The 5-minute Drake Check</p>
        {error ? <p style={{ color: "#ffb4a2" }}>{error}</p> : null}
        {phase === "start" ? (
          <div style={{ display: "grid", gap: 14, marginTop: 18 }}>
            <h1 style={{ margin: 0, fontSize: 40, lineHeight: 1.05 }}>How healthy are your business finances, really?</h1>
            <button type="button" style={{ ...cardStyle, cursor: prefillReady ? "pointer" : "not-allowed", textAlign: "left", opacity: prefillReady ? 1 : 0.55 }} disabled={!prefillReady || busy} onClick={prefill}>
              <strong>Pre-fill from Purple Hat (December 2026)</strong>
              <span style={{ display: "block", marginTop: 6, color: "#5d6b63" }}>{prefillReady ? "Load December 2026 and review the 11 proposed answers." : prefillReason}</span>
            </button>
            <label style={{ ...cardStyle, cursor: "pointer" }}>
              <strong>Upload management report / financial statements</strong>
              <span style={{ display: "block", marginTop: 6, color: "#5d6b63" }}>PDF, Excel, or CSV. You’ll review anything we can read.</span>
              <input style={{ marginTop: 10 }} type="file" accept=".pdf,.xlsx,.csv,.txt,application/pdf" multiple disabled={busy} onChange={onUpload} />
            </label>
            <button type="button" style={{ ...cardStyle, cursor: "pointer", textAlign: "left" }} onClick={startEstimates}>
              <strong>Start with quick estimates (~5 mins)</strong>
              <span style={{ display: "block", marginTop: 6, color: "#5d6b63" }}>Answer all 18 questions. You can still enter exact numbers on any slide.</span>
            </button>
          </div>
        ) : null}
        {phase === "review" ? (
          <div style={{ marginTop: 18 }}>
            <ReviewCard
              figures={figures}
              proposed={proposed}
              notes={figures.notes}
              warnings={warnings}
              onFigure={onFigure}
              onChoice={(id, choice) => {
                setProposed((current) => ({ ...current, [id]: { ...(current[id] || {}), choice, partial: false } }));
                setAnswers((current) => ({ ...current, [id]: choice }));
              }}
              onBack={() => setPhase("start")}
              onContinue={continueRemaining}
            />
          </div>
        ) : null}
        {phase === "quiz" && question ? (
          <div style={{ marginTop: 18 }}>
            <div style={{ height: 8, borderRadius: 999, background: "#24302a", marginBottom: 16 }}>
              <div style={{ width: `${(question.number / 18) * 100}%`, height: "100%", borderRadius: 999, background: mint }} />
            </div>
            <QuestionCard
              question={question}
              figures={figures}
              answer={answers[question.id] || ""}
              mode={modes[question.id] || (question.quantitative && answers[question.id] ? "numbers" : "estimate")}
              note={noteFor(question, figures)}
              onMode={(mode) => setModes((current) => ({ ...current, [question.id]: mode }))}
              onAnswer={(choice) => setAnswers((current) => ({ ...current, [question.id]: choice }))}
              onFigure={onFigure}
              onBack={onBack}
              onNext={onNext}
              nextLabel={cursor === queue.length - 1 ? (busy ? "Scoring…" : "See the summary") : "Next"}
            />
          </div>
        ) : null}
        {phase === "results" && score ? (
          <article style={{ ...cardStyle, marginTop: 18 }}>
            <p style={{ margin: 0, color: mint, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", fontSize: 13 }}>Drake Score Prototype Summary</p>
            <h2 style={{ margin: "8px 0 0", fontSize: 36 }}>{score.overall == null ? "—" : score.overall}</h2>
            <p style={{ color: "#5d6b63" }}>Overall score, an equal average of the five areas. Question 1 is not scored. “Not sure” is left out of each average.</p>
            <div style={{ display: "grid", gap: 10 }}>
              {(score.areas || []).map((area) => (
                <div key={area.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 750 }}>
                    <span>{area.label}</span>
                    <span>{area.score == null ? "—" : area.score}</span>
                  </div>
                  <div style={{ height: 8, borderRadius: 999, background: "#e7eee9" }}>
                    <div style={{ width: `${area.score || 0}%`, height: "100%", borderRadius: 999, background: mint }} />
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: "grid", gap: 6, marginTop: 16 }}>
              {Object.values(score.ratios || {}).map((ratio) => (
                <p key={ratio.label} style={{ margin: 0 }}><strong>{ratio.label}:</strong> {ratio.display}</p>
              ))}
            </div>
            <p style={{ color: "#5d6b63", fontSize: 14 }}>{score.notes?.[0] || PROTOTYPE_NOTE}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button
                type="button"
                style={primaryStyle}
                onClick={() => {
                  setQueue(QUESTIONS.map((item) => item.id));
                  setCursor(0);
                  setFromReview(false);
                  setPhase("quiz");
                }}
              >
                Review Answers
              </button>
              <button
                type="button"
                style={{ ...quietStyle, color: "#14211b" }}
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
    </div>
  );
}
