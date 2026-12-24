import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Empty, ErrorNote, InfoNote, PageHeader, Status } from "../components/Ui.jsx";
import { formatDate, openAlerts, ruleLabel } from "../labels.js";

export default function AlertsPage({ token, onChange }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    let cancelled = false;
    api("/incidents", { token })
      .then((data) => {
        if (!cancelled) setRows(data || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const alerts = openAlerts(rows);
  const selected = alerts.find((alert) => alert.id === selectedId) || alerts[0] || null;
  const boxName = selected?.box_serial ? `Box ${selected.box_serial}` : "This laptop";
  const frozen = selected?.status === "UNDER_REVIEW";

  async function decide(decision) {
    if (!selected) return;
    setBusy(decision);
    setError("");
    setNote("");
    try {
      await api(`/incidents/${selected.id}/decision`, { method: "POST", token, body: { decision } });
      setRows((await api("/incidents", { token })) || []);
      onChange?.();
      setNote(decision === "ignore" ? `Alert dismissed. ${boxName} can move again.` : `${boxName} is frozen. It cannot be sent or accepted.`);
      setSelectedId(decision === "ignore" ? null : selected.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <PageHeader title="Alerts">An alert is a reason to look closer. It does not prove fraud.</PageHeader>
      <ErrorNote>{error}</ErrorNote>
      <InfoNote>{note}</InfoNote>
      {!rows && !error ? <p className="muted">Loading alerts…</p> : null}
      {rows && !alerts.length ? (
        <section className="panel">
          <Empty title="No open alerts">New ones appear here when a scan or handover conflicts with the record.</Empty>
        </section>
      ) : null}
      {selected ? (
        <div className="split">
          <section className="panel flush" aria-label="Open alerts">
            <ul className="picker">
              {alerts.map((alert) => {
                const latest = alert.alerts?.[alert.alerts.length - 1];
                return (
                  <li key={alert.id}>
                    <button
                      type="button"
                      aria-pressed={alert.id === selected.id}
                      onClick={() => {
                        setSelectedId(alert.id);
                        setNote("");
                      }}
                    >
                      <span>
                        <strong className="mono">{alert.box_serial || "No box ID"}</strong>
                        <span>{latest ? ruleLabel(latest.rule_code) : "No details"}</span>
                      </span>
                      <Status tone={alert.status === "OPEN" ? "bad" : "wait"}>{alert.status === "OPEN" ? "Open" : "Frozen"}</Status>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="panel">
            <h2>{boxName}</h2>
            <p className="muted">Opened {formatDate(selected.created_at)}</p>
            <h3>Evidence</h3>
            <ul className="evidence">
              {(selected.alerts || []).map((item) => (
                <li key={item.id}>
                  <strong>{ruleLabel(item.rule_code)}</strong>
                  <span>{item.reason}</span>
                </li>
              ))}
            </ul>
            {!selected.alerts?.length ? <p className="muted">No evidence details were recorded.</p> : null}
            <p>
              <a href={`#/history/${selected.product_uid}`}>Open the full history</a>
            </p>
            <div className="decision">
              <p>{frozen ? "This laptop is frozen. Dismiss the alert to let it move again." : "Freezing stops this laptop from being sent or accepted. Dismissing closes the alert."}</p>
              <div className="actions">
                {frozen ? null : (
                  <button className="btn danger" type="button" onClick={() => decide("freeze")} disabled={Boolean(busy)}>
                    {busy === "freeze" ? "Freezing…" : "Freeze this laptop"}
                  </button>
                )}
                <button className="btn" type="button" onClick={() => decide("ignore")} disabled={Boolean(busy)}>
                  {busy === "ignore" ? "Dismissing…" : "Dismiss alert"}
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
