import { eventPoints } from "../gps.js";
import { checkLabel, checkTone, eventLabel, formatDate, gpsLabel } from "../labels.js";
import AssessmentCard from "./AssessmentCard.jsx";
import GpsMap from "./GpsMap.jsx";
import { AlertTriangle, CheckCircle2, CircleHelp } from "./Icons.jsx";
import { Status } from "./Ui.jsx";

const FLAGS = [
  ["location_mismatch", "This scan is more than 50 km from the warehouse on record"],
  ["stolen_active", "Reported stolen"],
  ["recall_active", "Recalled"],
  ["hold_active", "On hold"],
  ["identity_revoked", "This product ID was retired"],
];

const PHYSICAL = [
  ["box_id", "Box ID", "box_serial"],
  ["seal_id", "Seal ID", "seal_serial"],
  ["seal_condition", "Seal", null],
  ["laptop_serial", "Laptop serial inside the box", null],
];

const INTEGRITY = {
  VERIFIED: "The signatures, the event chain and the blockchain copy all agree.",
  FAILED: "The signed history does not hold together.",
  UNVERIFIABLE: "The record could not be compared with the blockchain.",
  PENDING: "The digital checks are not finished yet.",
};

function verdict(result, flagged) {
  const integrity = result.record_integrity?.status;
  switch (result.final_status) {
    case "VALID":
      return {
        tone: "ok",
        icon: CheckCircle2,
        title: "The record checks out",
        text: "Now compare the box and seal below with the ones in front of you. The record alone does not prove the laptop is genuine.",
      };
    case "SUSPICIOUS":
      return {
        tone: "bad",
        icon: AlertTriangle,
        title: "Do not accept this laptop yet",
        text: flagged.length ? "It has been flagged for the reasons below." : "It needs a review before it moves.",
      };
    case "INVALID":
      return {
        tone: "bad",
        icon: AlertTriangle,
        title: "The digital record failed its check",
        text: "Do not accept the laptop. Ask the sender and the manufacturer to investigate.",
      };
    case "UNKNOWN":
      return {
        tone: "wait",
        icon: CircleHelp,
        title: "No record found for this code",
        text: "Check the code for typing mistakes. If it is correct, the laptop is not registered here.",
      };
    default:
      return integrity === "UNVERIFIABLE"
        ? { tone: "wait", icon: CircleHelp, title: "The record can’t be checked right now", text: "This does not mean it was changed. Try again later." }
        : { tone: "wait", icon: CircleHelp, title: "Registration isn’t finished", text: "Try again in a few minutes." };
  }
}

function chainLink(event, prior) {
  const strip = (value) => (value || "").toLowerCase().replace(/^0x/, "");
  const previous = strip(event.previous_hash);
  if (!prior) return !previous || previous === "0".repeat(64) ? "First event" : "Broken link";
  return previous && previous === strip(prior.event_hash) ? "Linked to the event before" : "Broken link";
}

function MailAlert({ mail, suspicious }) {
  if (!mail?.queued && !suspicious) return null;
  const to = (mail?.to || []).join(", ");
  let text;
  if (mail?.queued && mail.channel !== "outbox") text = `Email sent to ${to || "the registered parties"}.`;
  else if (mail?.queued)
    text = `Email for ${to || "the registered parties"} was not delivered. A copy is in mail_outbox/${mail.outbox || ""}. ${mail.detail || "SMTP is not set up."}`;
  else text = mail?.detail || "No email was sent. No registered address was found for the manufacturer or current holder.";
  return (
    <section className="panel">
      <h3>Email alert</h3>
      <p>{text}</p>
      {!mail?.queued && to ? <p className="small">Meant for: {to}</p> : null}
    </section>
  );
}

export default function VerifyResult({ result, full = false }) {
  if (!result) return null;
  const integrity = result.record_integrity || {};
  const physical = result.physical_checks || {};
  const flags = result.restriction_flags || {};
  const flagged = FLAGS.filter(([key]) => flags[key] === true).map(([, label]) => label);
  if (flags.authenticity_verdict && flags.authenticity_verdict !== "UNDETERMINED") {
    flagged.push(`Investigator decision: ${String(flags.authenticity_verdict).replaceAll("_", " ").toLowerCase()}`);
  }
  const events = result.events || [];
  const points = eventPoints(events);
  const { tone, icon: Icon, title, text } = verdict(result, flagged);
  const hasEvidence = result.final_status === "VALID" && (result.assessment?.hypotheses || []).some((item) => Number(item.support_score) > 0);
  const unknown = result.final_status === "UNKNOWN";
  const model = [result.brand, result.model_name].filter(Boolean).join(" ");
  const serial = full ? result.serial_number : result.serial_number_masked;

  return (
    <div className="stack">
      <section className={`verdict ${tone}`}>
        <Icon />
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
          {hasEvidence ? <p>Some evidence of a problem is also on record. Read it below before you decide.</p> : null}
          {flagged.length ? (
            <ul>
              {flagged.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      {unknown ? null : (
        <>
          <section className="panel">
            <h3>{model || "Unknown model"}</h3>
            {serial ? <p className="muted mono">Serial {serial}</p> : null}
            <p className="small">Expected box and seal, with the status stored in the record.</p>
            <dl className="checks">
              {PHYSICAL.map(([key, label, serialKey]) => {
                const status = physical[key] || "NOT_CHECKED";
                const expected = serialKey ? physical[serialKey] : null;
                return (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>
                      {expected ? <strong className="mono">{expected}</strong> : null}
                      <Status tone={checkTone(status)}>{checkLabel(status)}</Status>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>

          <section className="panel">
            <h3>Digital record</h3>
            <p>
              {INTEGRITY[integrity.status] || "The record could not be checked."}
              {integrity.failing_layer ? ` The ${integrity.failing_layer} check failed.` : ""}
            </p>
            {(integrity.reasons || []).map((reason) => (
              <p key={reason} className="small">
                {reason}
              </p>
            ))}
          </section>

          <AssessmentCard assessment={result.assessment} />
        </>
      )}

      <MailAlert mail={result.mail_alert} suspicious={result.final_status === "SUSPICIOUS" && !full} />

      {events.length ? (
        <section className="panel">
          <h3>Journey so far</h3>
          <ol className="timeline">
            {events.map((event, index) => {
              const link = full ? chainLink(event, events[index - 1]) : "";
              return (
                <li key={`${event.seq}-${event.event_uid || event.event_type}`}>
                  <strong>{eventLabel(event.event_type)}</strong>
                  <span>
                    {event.occurred_at ? `${formatDate(event.occurred_at)}. ` : ""}
                    {gpsLabel(event.gps_status || event.gps?.gps_status)}
                  </span>
                  {full ? (
                    <details>
                      <summary className={link === "Broken link" ? "bad-text" : ""}>{link}</summary>
                      <dl className="hashes">
                        <dt>Event hash</dt>
                        <dd className="mono">{event.event_hash || "None"}</dd>
                        <dt>Previous hash</dt>
                        <dd className="mono">{event.previous_hash || "None"}</dd>
                      </dl>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ol>
          {points.length ? <GpsMap points={points} showTable={full} /> : null}
          {points.length ? <p className="small">Locations are reported by the scanning device and are not proof of place.</p> : null}
        </section>
      ) : null}
    </div>
  );
}
