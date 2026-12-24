import { useEffect, useMemo, useState } from "react";
import { api, newIdempotencyKey, pollOperation } from "../api.js";
import { GPS_NOT_REQUESTED } from "../gps.js";
import GpsField from "../components/GpsField.jsx";
import { Empty, ErrorNote, InfoNote, PageHeader, Status } from "../components/Ui.jsx";
import { chainLabel, checkLabel, checkTone, cleanName, isExpired, operationLabel, plural, transferState } from "../labels.js";

const LOCATION = {
  UNAVAILABLE: "Inspection saved. The distance to the destination warehouse could not be checked.",
  WITHIN_RADIUS: "Inspection saved within 50 km of the destination warehouse.",
  OUTSIDE_RADIUS: "Inspection saved more than 50 km from the destination warehouse. This does not block the handover.",
};

function locationCheckMessage(value) {
  return LOCATION[value] || (value ? `Location check: ${value}` : "");
}

const TERMINAL = { accept: "Acceptance", reject: "Rejection", cancel: "Cancellation" };

export default function SupplyPage({ token, me, transferUid, go }) {
  if (transferUid === "new") {
    if (me?.organization_type === "RETAILER") return <ErrorNote>Retailers receive shipments and cannot send them.</ErrorNote>;
    return <SendForm token={token} me={me} go={go} />;
  }
  if (transferUid) {
    return <TransferDetail token={token} me={me} transferUid={transferUid} go={go} />;
  }
  return <TransferHome token={token} me={me} />;
}

function TransferHome({ token, me }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const canSend = me?.organization_type === "MANUFACTURER" || me?.organization_type === "DISTRIBUTOR";

  useEffect(() => {
    let cancelled = false;
    api("/transfers", { token })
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

  return (
    <>
      <PageHeader
        title="Shipments"
        actions={
          canSend ? (
            <a className="btn primary" href="#/supply/new">
              Send a shipment
            </a>
          ) : null
        }
      >
        A laptop changes hands only after the receiver has checked its box and seal.
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>
      {!rows && !error ? <p className="muted">Loading shipments…</p> : null}
      {rows && !rows.length ? (
        <section className="panel">
          <Empty title="No shipments yet">{canSend ? "Send your first one to start a handover." : "Shipments sent to you appear here."}</Empty>
        </section>
      ) : null}
      {rows?.length ? (
        <section className="panel flush">
          <table className="list">
            <thead>
              <tr>
                <th>Shipment</th>
                <th>Laptops</th>
                <th>Status</th>
                <th>Blockchain</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const incoming = row.recipient_organization_id === me?.organization_id;
                const state = transferState(row);
                const receive = incoming && row.transfer_status === "INITIATED" && !isExpired(row);
                return (
                  <tr key={row.transfer_uid}>
                    <td data-label="Shipment">
                      <strong>{incoming ? "To you" : "From you"}</strong>
                      <span className="small mono" title={row.transfer_uid}>
                        {row.transfer_uid.slice(0, 8)}
                      </span>
                    </td>
                    <td data-label="Laptops">{row.item_count}</td>
                    <td data-label="Status">
                      <Status tone={state.tone}>{state.label}</Status>
                    </td>
                    <td data-label="Blockchain">{chainLabel(row.chain_status)}</td>
                    <td>
                      <div className="actions">
                        <a
                          className={`btn small-btn ${receive ? "primary" : ""}`}
                          href={`#/supply/${row.transfer_uid}`}
                          aria-label={`${receive ? "Receive" : "View"} shipment ${row.transfer_uid.slice(0, 8)}`}
                        >
                          {receive ? "Receive" : "View"}
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : null}
    </>
  );
}

function SendForm({ token, me, go }) {
  const recipientType = me.organization_type === "MANUFACTURER" ? "DISTRIBUTOR" : "RETAILER";
  const [inventory, setInventory] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [selected, setSelected] = useState([]);
  const [recipientId, setRecipientId] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [gps, setGps] = useState(GPS_NOT_REQUESTED);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [frozenUids, setFrozenUids] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api("/inventory", { token }), api("/organizations", { token }), api("/warehouses", { token })])
      .then(([inv, parties, ownWarehouses]) => {
        if (cancelled) return;
        const recipients = (parties || []).filter((org) => org.organization_type === recipientType);
        setInventory(inv || []);
        setLoaded(true);
        setOrgs(recipients);
        setWarehouses(ownWarehouses || []);
        if (recipients[0]) setRecipientId(String(recipients[0].organization_id));
        if (ownWarehouses?.[0]) setSourceId(String(ownWarehouses[0].warehouse_id));
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token, recipientType]);

  useEffect(() => {
    let cancelled = false;
    api("/incidents", { token })
      .then((rows) => {
        if (cancelled) return;
        setFrozenUids(
          (rows || [])
            .filter((row) => row.status === "UNDER_REVIEW")
            .map((row) => row.product_uid),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]);

  const destWarehouses = useMemo(() => {
    const org = orgs.find((item) => String(item.organization_id) === String(recipientId));
    return org?.warehouses || [];
  }, [orgs, recipientId]);

  useEffect(() => {
    if (destWarehouses[0]) setDestinationId(String(destWarehouses[0].warehouse_id));
    else setDestinationId("");
  }, [destWarehouses]);

  const keepAtManufacturer = me.organization_type === "MANUFACTURER" && inventory.length > 1;
  const maxSelectable = Math.min(20, inventory.length - (keepAtManufacturer ? 1 : 0));

  function toggle(uid) {
    if (frozenUids.includes(uid)) return;
    setSelected((current) => {
      if (current.includes(uid)) return current.filter((item) => item !== uid);
      if (current.length >= maxSelectable) return current;
      return current.concat(uid);
    });
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const created = await api("/transfers", {
        method: "POST",
        token,
        idempotencyKey: newIdempotencyKey(),
        body: {
          recipient_organization_id: Number(recipientId),
          destination_warehouse_id: Number(destinationId),
          source_warehouse_id: sourceId ? Number(sourceId) : null,
          product_uids: selected,
          gps,
        },
      });
      const polled = await pollOperation(token, created.operation_uid);
      if (polled.status === "CONFIRMED") go(`/supply/${created.transfer_uid}`);
      else setError(polled.error_detail || polled.error_code || `The shipment is ${operationLabel(polled.status)}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Send a shipment"
        actions={
          <a className="btn" href="#/supply">
            Back to shipments
          </a>
        }
      >
        The laptops stay in your custody until the receiver accepts them.
      </PageHeader>
      <form className="panel form" onSubmit={submit}>
        <fieldset>
          <legend>
            Laptops to send
            <span className="small">
              {selected.length} of {Math.max(0, maxSelectable)} selected
            </span>
          </legend>
          <div className="ticks">
            {inventory.map((row) => {
              const isFrozen = frozenUids.includes(row.product_uid);
              const checked = selected.includes(row.product_uid);
              return (
                <label key={row.product_uid} className="tick">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isFrozen || (!checked && selected.length >= maxSelectable)}
                    onChange={() => toggle(row.product_uid)}
                  />
                  <span className="mono">{row.serial_number}</span>
                  {isFrozen ? <Status tone="wait">Frozen</Status> : null}
                </label>
              );
            })}
          </div>
          {loaded && !inventory.length ? <p className="muted">You have no laptops to send.</p> : null}
          {keepAtManufacturer ? <p className="small">At least one laptop must stay with you.</p> : null}
          {inventory.some((row) => frozenUids.includes(row.product_uid)) ? (
            <p className="small">
              Frozen laptops cannot be sent. <a href="#/alerts">Review their alerts</a>
            </p>
          ) : null}
        </fieldset>
        <div className="form-grid">
          <label className="field">
            Send to
            <select value={recipientId} onChange={(event) => setRecipientId(event.target.value)} required>
              {!orgs.length ? <option value="">No receiver available</option> : null}
              {orgs.map((org) => (
                <option key={org.organization_id} value={org.organization_id}>
                  {cleanName(org.organization_name)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Their warehouse
            <select value={destinationId} onChange={(event) => setDestinationId(event.target.value)} required>
              {destWarehouses.map((warehouse) => (
                <option key={warehouse.warehouse_id} value={warehouse.warehouse_id}>
                  {warehouse.warehouse_name} ({warehouse.warehouse_code})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Your warehouse
            <select value={sourceId} onChange={(event) => setSourceId(event.target.value)}>
              {warehouses.map((warehouse) => (
                <option key={warehouse.warehouse_id} value={warehouse.warehouse_id}>
                  {warehouse.warehouse_name} ({warehouse.warehouse_code})
                </option>
              ))}
            </select>
          </label>
        </div>
        <GpsField value={gps} onChange={setGps} />
        <ErrorNote>{error}</ErrorNote>
        <button className="btn primary" type="submit" disabled={busy || !selected.length}>
          {busy ? "Sending…" : "Send shipment"}
        </button>
      </form>
    </>
  );
}

function TransferDetail({ token, me, transferUid, go }) {
  const [transfer, setTransfer] = useState(null);
  const [items, setItems] = useState([]);
  const [gps, setGps] = useState(GPS_NOT_REQUESTED);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState("");
  const [frozen, setFrozen] = useState(false);

  // After a refused inspection the typed values stay, so the inspector can see what did not match.
  async function reload({ keepTyped = false } = {}) {
    const data = await api(`/transfers/${transferUid}`, { token });
    setTransfer(data);
    const typed = new Map(keepTyped ? items.map((item) => [item.product_uid, item]) : []);
    setItems(
      (data.items || []).map((item) => ({
        product_uid: item.product_uid,
        box_serial: typed.get(item.product_uid)?.box_serial ?? item.expected_box_serial ?? "",
        seal_id: typed.get(item.product_uid)?.seal_id ?? item.expected_seal_id ?? "",
        condition: typed.get(item.product_uid)?.condition ?? "INTACT",
        outcome: item.item_outcome,
        laptop_internal_serial_check: item.laptop_internal_serial_check,
        expected_box_serial: item.expected_box_serial,
        expected_seal_id: item.expected_seal_id,
      })),
    );
  }

  useEffect(() => {
    let cancelled = false;
    reload().catch((err) => {
      if (!cancelled) setError(err.message);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, transferUid]);

  function patchItem(index, field, value) {
    setItems((current) => current.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  useEffect(() => {
    if (!transfer?.items) return undefined;
    let cancelled = false;
    api("/incidents", { token })
      .then((rows) => {
        if (cancelled) return;
        const open = new Set(
          (rows || [])
            .filter((row) => row.status === "UNDER_REVIEW")
            .map((row) => row.product_uid),
        );
        setFrozen(transfer.items.some((item) => open.has(item.product_uid)));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, transfer]);

  const incoming = transfer && transfer.recipient_organization_id === me.organization_id;
  const outgoing = transfer && transfer.sender_organization_id === me.organization_id;
  const waiting = transfer?.transfer_status === "INITIATED";
  const canInspect = incoming && transfer.transfer_status === "INITIATED" && transfer.chain_status === "CONFIRMED" && !transfer.expired;
  const allMatched = items.length && items.every((item) => item.outcome === "MATCHED");

  async function submitReceipts() {
    setBusy("receipts");
    setError("");
    setInfo("");
    try {
      const result = await api(`/transfers/${transferUid}/receipts`, {
        method: "POST",
        token,
        body: {
          gps,
          items: items.map(({ product_uid, box_serial, seal_id, condition }) => ({
            product_uid,
            box_serial,
            seal_id,
            condition,
            mode: "SEALED",
          })),
        },
      });
      setInfo(locationCheckMessage(result.location_check));
      await reload();
    } catch (err) {
      setError(
        err.data?.detail?.code === "HANDOVER_MISMATCH"
          ? "The inspection does not match the record, so nothing has moved. Check the numbers again. If they are right, reject the shipment."
          : err.message,
      );
      try {
        await reload({ keepTyped: true });
      } catch {
        /* keep the receipt error */
      }
    } finally {
      setBusy("");
    }
  }

  async function runTerminal(kind) {
    setBusy(kind);
    setError("");
    try {
      const created = await api(`/transfers/${transferUid}/${kind}`, {
        method: "POST",
        token,
        body: kind === "accept" ? { gps } : undefined,
      });
      const polled = await pollOperation(token, created.operation_uid);
      setInfo(`${TERMINAL[kind]} ${operationLabel(polled.status)}.`);
      if (kind === "accept" && polled.status === "CONFIRMED") go("/products");
      else await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  if (!transfer) {
    return error ? <ErrorNote>{error}</ErrorNote> : <p className="muted">Loading shipment…</p>;
  }

  const state = transferState(transfer);

  return (
    <>
      <PageHeader
        title={`${plural(items.length, "laptop")} ${incoming ? "to you" : "from you"}`}
        actions={
          <a className="btn" href="#/supply">
            Back to shipments
          </a>
        }
      >
        <Status tone={state.tone}>{state.label}</Status> {chainLabel(transfer.chain_status)}
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>
      <InfoNote>{info}</InfoNote>
      {canInspect ? (
        <section className="panel form">
          <h2>Inspect the sealed box</h2>
          <p>Read each number from the box and the seal. Correct the field if it differs from the record. Do not open the box.</p>
          {frozen ? <ErrorNote>A laptop in this shipment is frozen. Resolve its alert first.</ErrorNote> : null}
          {items.map((item, index) => (
            <fieldset key={item.product_uid}>
              <legend>
                Box {item.expected_box_serial || item.box_serial}
                <Status tone={checkTone(item.outcome)}>{checkLabel(item.outcome)}</Status>
              </legend>
              <div className="form-grid">
                <label className="field">
                  Box ID on the box
                  <input value={item.box_serial} onChange={(event) => patchItem(index, "box_serial", event.target.value)} />
                </label>
                <label className="field">
                  Seal ID on the seal
                  <input value={item.seal_id} onChange={(event) => patchItem(index, "seal_id", event.target.value)} />
                </label>
                <label className="field">
                  Seal condition
                  <select value={item.condition} onChange={(event) => patchItem(index, "condition", event.target.value)}>
                    {["INTACT", "BROKEN", "MISSING", "UNKNOWN"].map((value) => (
                      <option key={value} value={value}>
                        {checkLabel(value)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </fieldset>
          ))}
          <GpsField value={gps} onChange={setGps} />
          <p className="small">{allMatched ? "Everything matches. You can accept the shipment." : "You can accept once the inspection is saved and everything matches."}</p>
          <div className="actions">
            <button className={`btn ${allMatched ? "" : "primary"}`} type="button" onClick={submitReceipts} disabled={Boolean(busy) || frozen}>
              {busy === "receipts" ? "Saving…" : "Save inspection"}
            </button>
            <button className={`btn ${allMatched ? "primary" : ""}`} type="button" onClick={() => runTerminal("accept")} disabled={Boolean(busy) || !allMatched || frozen}>
              {busy === "accept" ? "Accepting…" : "Accept shipment"}
            </button>
            <button className="btn danger" type="button" onClick={() => runTerminal("reject")} disabled={Boolean(busy)}>
              {busy === "reject" ? "Rejecting…" : "Reject shipment"}
            </button>
          </div>
        </section>
      ) : (
        <section className="panel flush">
          <table className="list">
            <thead>
              <tr>
                <th>Box ID</th>
                <th>Seal ID</th>
                <th>Inspection</th>
                <th>Laptop serial</th>
              </tr>
            </thead>
            <tbody>
              {(transfer.items || []).map((item) => (
                <tr key={item.product_uid}>
                  <td data-label="Box ID">
                    <strong className="mono">{item.expected_box_serial || "Unknown"}</strong>
                  </td>
                  <td data-label="Seal ID" className="mono">
                    {item.expected_seal_id || "Unknown"}
                  </td>
                  <td data-label="Inspection">
                    <Status tone={checkTone(item.item_outcome)}>{checkLabel(item.item_outcome)}</Status>
                  </td>
                  <td data-label="Laptop serial">{checkLabel(item.laptop_internal_serial_check || "NOT_CHECKED")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {outgoing && waiting ? (
        <div className="actions after">
          <button className="btn danger" type="button" onClick={() => runTerminal("cancel")} disabled={Boolean(busy)}>
            {busy === "cancel" ? "Cancelling…" : "Cancel shipment"}
          </button>
        </div>
      ) : null}
    </>
  );
}
