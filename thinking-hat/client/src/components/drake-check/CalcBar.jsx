export default function CalcBar({ metric, bucket, formula, missing, overridden, choice }) {
  let text;
  if (overridden && choice) {
    text = <>Your answer: <b>{choice}</b>{formula ? <>&nbsp;·&nbsp;{formula}</> : null}</>;
  } else if (missing || !bucket) {
    text = <>Enter the missing figure{formula ? <>&nbsp;·&nbsp;{formula}</> : null}</>;
  } else {
    text = <>Auto-selected: <b>{bucket}</b>{formula ? <>&nbsp;·&nbsp;{formula}</> : null}</>;
  }
  return (
    <div className="dcl-ratio">
      <div className="num">{metric || "—"}</div>
      <div className="arrow">→</div>
      <div className="txt">{text}</div>
    </div>
  );
}
