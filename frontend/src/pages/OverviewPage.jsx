import { useEffect, useState } from "react";
import { api } from "../api.js";
import { ErrorNote, PageHeader, Status } from "../components/Ui.jsx";
import { isExpired, openAlerts, plural, ROLE, ruleLabel, transferState } from "../labels.js";

// The API lists laptops an organization made or holds, so only a manufacturer can see all three stages.
const STAGES = ["MANUFACTURER", "DISTRIBUTOR", "RETAILER"];
const MAX_BOXES = 60;

export default function OverviewPage({ token, me }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api("/inventory", { token }),
      api("/transfers", { token }),
      api("/labels", { token }).catch(() => []),
      api("/incidents", { token }).catch(() => []),
    ])
      .then(([inventory, transfers, labels, incidents]) => {
        if (cancelled) return;
        setData({ inventory: inventory || [], transfers: transfers || [], labels: labels || [], incidents: incidents || [] });
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!data) {
    return (
      <>
        <PageHeader title="Overview" />
        {error ? <ErrorNote>{error}</ErrorNote> : <p className="muted">Loading your laptops…</p>}
      </>
    );
  }

  const { inventory, transfers, labels } = data;
  const orgId = me?.organization_id;
  const mine = new Set(inventory.map((row) => row.product_uid));
  const alerts = openAlerts(data.incidents);
  const flagged = new Map(alerts.map((row) => [row.product_uid, row.status === "UNDER_REVIEW" ? "frozen" : "alert"]));
  const waiting = transfers.filter((row) => row.transfer_status === "INITIATED" && !isExpired(row));
  const toReceive = waiting.filter((row) => row.recipient_organization_id === orgId);
  const onTheWay = waiting.filter((row) => row.sender_organization_id === orgId);
  const role = me?.organization_type;
  const made = role === "MANUFACTURER";
  const stages = made ? STAGES : [role];
  const inView = new Set(labels.map((row) => flagged.get(row.product_uid)));

  return (
    <>
      <PageHeader
        title={`You hold ${plural(inventory.length, "laptop")}`}
        actions={
          <>
            {role === "MANUFACTURER" ? (
              <a className="btn" href="#/products/new">
                Register a laptop
              </a>
            ) : null}
            {role !== "RETAILER" ? (
              <a className="btn primary" href="#/supply/new">
                Send a shipment
              </a>
            ) : (
              <a className="btn primary" href="#/verify">
                Verify a laptop
              </a>
            )}
          </>
        }
      />

      <section className="panel">
        <h2>{made ? "Where the laptops you registered are now" : "In your custody"}</h2>
        <p className="muted">Each box is one laptop. Open one to see its history.</p>
        <ol className={`stages ${made ? "" : "single"}`}>
          {stages.map((stage) => {
            const rows = labels.filter((row) => row.custodian === stage);
            return (
              <li key={stage} className={stage === role ? "yours" : ""}>
                <h3>
                  {ROLE[stage]}
                  {stage === role ? " (your role)" : ""}
                </h3>
                <p className="stage-count">{rows.length}</p>
                <div className="boxes">
                  {rows.slice(0, MAX_BOXES).map((row) => {
                    const state = flagged.get(row.product_uid) || (mine.has(row.product_uid) ? "mine" : "");
                    const note = { frozen: ", frozen", alert: ", open alert", mine: ", held by you" }[state] || "";
                    return (
                      <a
                        key={row.product_uid}
                        className={`box ${state}`}
                        href={`#/history/${row.product_uid}`}
                        title={`Box ${row.box_serial}${note}`}
                        aria-label={`Box ${row.box_serial}${note}`}
                      />
                    );
                  })}
                </div>
                {rows.length > MAX_BOXES ? <p className="small">First {MAX_BOXES} shown</p> : null}
              </li>
            );
          })}
        </ol>
        <ul className="legend">
          <li>
            <span className="box mine" /> Held by you
          </li>
          {made ? (
            <li>
              <span className="box" /> Held by others
            </li>
          ) : null}
          {inView.has("alert") ? (
            <li>
              <span className="box alert" /> Open alert
            </li>
          ) : null}
          {inView.has("frozen") ? (
            <li>
              <span className="box frozen" /> Frozen
            </li>
          ) : null}
        </ul>
      </section>

      <div className="columns">
        <section className="panel">
          <h2>Waiting for you</h2>
          {!toReceive.length && !alerts.length ? <p className="muted">Nothing to receive and no open alerts.</p> : null}
          <ul className="rows">
            {toReceive.map((row) => (
              <li key={row.transfer_uid}>
                <a href={`#/supply/${row.transfer_uid}`}>
                  <strong>Receive {plural(row.item_count, "laptop")}</strong>
                  <span>Check the box and seal, then accept</span>
                </a>
              </li>
            ))}
            {alerts.slice(0, 4).map((row) => (
              <li key={row.id}>
                <a href="#/alerts">
                  <strong>{row.alerts?.length ? ruleLabel(row.alerts[row.alerts.length - 1].rule_code) : "Alert"}</strong>
                  <span>Box {row.box_serial || "unknown"}</span>
                </a>
                <Status tone={row.status === "OPEN" ? "bad" : "wait"}>{row.status === "OPEN" ? "Open" : "Frozen"}</Status>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>Recent shipments</h2>
          {onTheWay.length ? <p className="muted">{plural(onTheWay.length, "shipment")} sent and not received yet.</p> : null}
          {!transfers.length ? <p className="muted">No shipments yet.</p> : null}
          <ul className="rows">
            {transfers.slice(0, 5).map((row) => {
              const state = transferState(row);
              return (
                <li key={row.transfer_uid}>
                  <a href={`#/supply/${row.transfer_uid}`}>
                    <strong>
                      {plural(row.item_count, "laptop")} {row.recipient_organization_id === orgId ? "to you" : "sent"}
                    </strong>
                    <span className="mono">{row.transfer_uid.slice(0, 8)}</span>
                  </a>
                  <Status tone={state.tone}>{state.label}</Status>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
