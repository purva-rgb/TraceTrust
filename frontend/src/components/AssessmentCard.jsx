import { CAUSE_COPY, supportPoints } from "../fusion.js";

const MISSING_COPY = { gps: "scan location", laptop_serial: "laptop serial" };

export default function AssessmentCard({ assessment }) {
  if (!assessment) return null;
  const causes = (assessment.hypotheses || [])
    .map((item) => ({
      cause: item.cause,
      label: CAUSE_COPY[item.cause] || item.label || item.cause,
      points: item.support_points ?? supportPoints(item.support_score),
      reasons: item.reasons || [],
    }))
    .filter((item) => item.points > 0)
    .sort((a, b) => b.points - a.points);
  const missing = (assessment.missing_checks || []).map((key) => MISSING_COPY[key] || String(key).replaceAll("_", " "));

  return (
    <section className="panel">
      <h3>Evidence of a problem</h3>
      {causes.length ? (
        <ul className="causes">
          {causes.map((item) => (
            <li key={item.cause}>
              <div className="cause-line">
                <strong>{item.label}</strong>
                <span>
                  <strong>{item.points}</strong> out of 100
                </span>
              </div>
              <div className="parts" aria-hidden="true">
                <span style={{ width: `${Math.min(100, item.points)}%` }} />
              </div>
              {item.reasons.map((reason) => (
                <p key={reason} className="small">
                  {reason}
                </p>
              ))}
            </li>
          ))}
        </ul>
      ) : (
        <p>No evidence of copying, swapping, diversion or tampering is on record.</p>
      )}
      {causes.length ? <p className="small">Points measure how much evidence supports each cause. They are not a probability.</p> : null}
      {missing.length ? <p className="small">Not part of this check: {missing.join(", ")}.</p> : null}
    </section>
  );
}
