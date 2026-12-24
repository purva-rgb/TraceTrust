import { useState } from "react";
import { QrCode } from "../components/Icons.jsx";

// Worked examples from the scoring policy in the README: weight x trust x 100.
const EXAMPLES = [
  {
    key: "copy",
    label: "Copied QR code",
    story: "Three registered scanners read the same code in places too far apart to travel between.",
    cause: "Copied QR code",
    parts: [
      { label: "Seen too far apart", points: 40 },
      { label: "Burst of scans", points: 24 },
    ],
  },
  {
    key: "swap",
    label: "Swapped box",
    story: "At the handover, staff type in a box ID and a seal ID that both differ from the record. The handover is refused and nothing moves.",
    cause: "Box or seal swap",
    parts: [
      { label: "Wrong box ID", points: 24.5 },
      { label: "Wrong seal ID", points: 24.5 },
    ],
  },
  {
    key: "edit",
    label: "Edited record",
    story: "Someone changes a past event in the database. Its signature fails and it no longer matches the copy on the blockchain.",
    cause: "Record was altered",
    parts: [
      { label: "Differs from the blockchain", points: 60 },
      { label: "Signature fails", points: 40 },
    ],
  },
];

export default function HomePage({ onCheck }) {
  const [code, setCode] = useState("");
  const [picked, setPicked] = useState(EXAMPLES[0].key);
  const example = EXAMPLES.find((item) => item.key === picked);
  const total = example.parts.reduce((sum, part) => sum + part.points, 0);

  return (
    <main>
      <section className="carton">
        <div className="tape" aria-hidden="true">
          <span>Do not accept if this seal is broken</span>
          <span>Do not accept if this seal is broken</span>
        </div>
        <div className="label">
          <h1>Check the laptop before you accept the box</h1>
          <p>TraceTrust looks up the signed record of every handover and tells you which box and seal to expect.</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (code.trim()) onCheck(code.trim());
            }}
          >
            <label htmlFor="home-code">Product ID or QR text</label>
            <div className="inline-form">
              <input id="home-code" value={code} onChange={(event) => setCode(event.target.value)} autoComplete="off" spellCheck="false" required />
              <button type="submit" className="btn primary">
                Check record
              </button>
            </div>
          </form>
          <a className="btn" href="#/verify">
            <QrCode />
            Scan a QR code
          </a>
        </div>
      </section>

      <section className="band examples">
        <div>
          <h2>What a problem looks like</h2>
          <p>Pick an example to see the evidence and how strongly it supports one cause.</p>
          <div className="choices" role="group" aria-label="Example problems">
            {EXAMPLES.map((item) => (
              <button key={item.key} type="button" aria-pressed={item.key === picked} onClick={() => setPicked(item.key)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="example" aria-live="polite">
          <p className="example-story">{example.story}</p>
          <p className="example-score">
            <strong>{total}</strong> out of 100 for “{example.cause}”
          </p>
          <div className="parts" aria-hidden="true">
            {example.parts.map((part) => (
              <span key={part.label} style={{ width: `${part.points}%` }} />
            ))}
          </div>
          <ul>
            {example.parts.map((part) => (
              <li key={part.label}>
                {part.label}
                <strong>{part.points} points</strong>
              </li>
            ))}
          </ul>
          <p className="small">Example figures from the scoring rules. The score measures evidence. It is not a probability.</p>
        </div>
      </section>

      <section className="band route">
        <h2>Three organizations, two checked handovers</h2>
        <ol>
          <li>
            <h3>Manufacturer</h3>
            <p>Registers the laptop with its box ID, seal ID and QR code.</p>
          </li>
          <li>
            <h3>Distributor</h3>
            <p>Inspects the box and seal, then accepts. If either is wrong, the laptop stays with the manufacturer on record.</p>
          </li>
          <li>
            <h3>Retailer</h3>
            <p>Repeats the same inspection before taking the laptop into stock.</p>
          </li>
        </ol>
      </section>

      <section className="band limits">
        <h2>A clean record does not prove the laptop is genuine</h2>
        <div>
          <p>A QR code can be copied, and a good fake seal can fool the eye. TraceTrust makes conflicts visible. It cannot see inside a sealed box, so the laptop’s own serial is always shown as “Not checked”.</p>
          <p>TraceTrust is a working prototype. Treat an alert as a reason to investigate.</p>
        </div>
      </section>
    </main>
  );
}
