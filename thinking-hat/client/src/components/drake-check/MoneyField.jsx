import { useEffect, useState } from "react";
import { parseMoney } from "./theme";

export function figureText(value) {
  if (value == null || value === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  if (Math.abs(number - Math.round(number)) < 1e-9) return String(Math.round(number));
  return String(Math.round(number * 100) / 100);
}

export default function MoneyField({ value, onChange, label, id }) {
  const [text, setText] = useState(() => figureText(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(figureText(value));
  }, [value, focused]);

  return (
    <div className="field">
      <span className="ccy">$</span>
      <input
        id={id}
        inputMode="decimal"
        placeholder="Enter"
        aria-label={label}
        autoComplete="off"
        value={text}
        onFocus={() => {
          setFocused(true);
          setText(figureText(value));
        }}
        onBlur={() => setFocused(false)}
        onChange={(event) => {
          setText(event.target.value);
          onChange(parseMoney(event.target.value));
        }}
      />
    </div>
  );
}
