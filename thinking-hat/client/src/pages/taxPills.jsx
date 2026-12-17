import { useEffect, useRef, useState } from "react";

const TONES = {
  "Not started": "idle",
  Collecting: "collect",
  "Waiting on client": "wait",
  "Waiting on W-9s": "wait",
  "Waiting on documents": "wait",
  Received: "received",
  Completed: "done",
  "Not applicable": "na",
  Overdue: "overdue",
  "In review": "review",
  "Filled - draft": "collect",
  "Not generated": "wait",
  "On hold - FL DOR site down": "idle",
  "Waiting on client": "wait",
  "Not needed": "na",
  "Needs signature": "review",
  Filed: "received",
  Draft: "idle",
  Sent: "received",
  "Dummy - draft": "idle",
  Dummy: "idle",
};

export function statusTone(status) {
  return TONES[status] || "idle";
}

export function statusLabel(status) {
  return status === "Completed" ? "✓ Completed" : status;
}

export function TaxPill({ tone = "idle", title, children }) {
  return <span className={`tax-pill-ui is-${tone}`} title={title}>{children}</span>;
}

export function StatusPick({ value, options, manual, busy, label, canComplete = true, onChange, onReset }) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState(null);
  const rootRef = useRef(null);
  const tone = statusTone(value);

  useEffect(() => {
    if (!open) return undefined;
    function onPointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    function onKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (busy) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      const menuHeight = 240;
      const below = window.innerHeight - rect.bottom;
      const top = below < menuHeight && rect.top > below ? Math.max(8, rect.top - menuHeight) : rect.bottom + 4;
      setPlace({ top, left: Math.min(rect.left, window.innerWidth - 200) });
    }
    setOpen((current) => !current);
  }

  return (
    <div className="tax-status-pick" ref={rootRef}>
      <button
        type="button"
        className={`tax-pill-ui tax-pill-select is-${tone}`}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={busy}
        onClick={toggle}
      >
        <span>{statusLabel(value)}</span>
        <span className="tax-caret" aria-hidden="true" />
      </button>
      {open && place ? (
        <ul className="tax-status-menu" role="listbox" aria-label={label} style={{ top: place.top, left: place.left }}>
          {options.map((option) => {
            const locked = option === "Completed" && !canComplete;
            return (
              <li key={option}>
                <button
                  type="button"
                  role="option"
                  className={`tax-pill-ui is-${statusTone(option)}`}
                  aria-selected={option === value}
                  disabled={locked}
                  title={locked ? "Needs Ben, Moné and Drake sign-off" : undefined}
                  onClick={() => {
                    setOpen(false);
                    if (option !== value) onChange(option);
                  }}
                >
                  {statusLabel(option)}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {manual ? (
        <>
          <TaxPill tone="manual">Manual</TaxPill>
          <button type="button" className="tax-link" disabled={busy} onClick={onReset}>Reset to automatic</button>
        </>
      ) : null}
    </div>
  );
}
