import { useEffect, useMemo, useRef, useState } from "react";
import { api, newIdempotencyKey, pollOperation } from "../api.js";
import { GPS_NOT_REQUESTED } from "../gps.js";
import GpsField from "../components/GpsField.jsx";
import QrCard from "../components/QrCard.jsx";
import { ErrorNote, PageHeader, Status } from "../components/Ui.jsx";
import { operationLabel, plural, roleLabel } from "../labels.js";

const FILTERS = ["All", "Held by you", "Held by others"];

export default function ProductsPage({ token, me, creating = false, go }) {
  const [labels, setLabels] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");
  const [label, setLabel] = useState(null);
  const dialogRef = useRef(null);
  const manufacturer = me?.organization_type === "MANUFACTURER";

  async function refresh() {
    const [labelRows, inventoryRows] = await Promise.all([api("/labels", { token }), api("/inventory", { token })]);
    setLabels(labelRows || []);
    setInventory(inventoryRows || []);
  }

  useEffect(() => {
    let cancelled = false;
    refresh().catch((err) => {
      if (!cancelled) setError(err.message);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // The native dialog traps focus and gives it back to the button that opened it.
  useEffect(() => {
    if (label && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [label, creating]);

  const owned = useMemo(() => new Set(inventory.map((row) => row.product_uid)), [inventory]);
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (labels || [])
      .map((row) => ({ ...row, status: owned.has(row.product_uid) ? "Held by you" : "Held by others" }))
      .filter((row) => {
        const hay = `${row.product_uid} ${row.serial_number} ${row.box_serial} ${row.seal_id} ${row.custodian || ""}`.toLowerCase();
        return hay.includes(needle) && (filter === "All" || row.status === filter);
      });
  }, [labels, owned, query, filter]);

  async function openQr(uid) {
    setError("");
    try {
      setLabel(await api(`/products/${uid}/qr`, { token }));
    } catch (err) {
      setError(err.message);
    }
  }

  const qrDialog = (
    <dialog ref={dialogRef} className="dialog" aria-labelledby="qr-title" onClose={() => setLabel(null)}>
      {label ? (
        <>
          <h2 id="qr-title">QR label</h2>
          <QrCard payload={label.qr_payload} serial={label.serial_number} box={label.box_serial} seal={label.seal_id} onClose={() => dialogRef.current?.close()} />
        </>
      ) : null}
    </dialog>
  );

  if (creating && manufacturer) {
    return (
      <>
        <PageHeader
          title="Register a laptop"
          actions={
            <a className="btn" href="#/products">
              Back to products
            </a>
          }
        >
          Enter the numbers exactly as printed. They are compared at every handover.
        </PageHeader>
        <ErrorNote>{error}</ErrorNote>
        <RegisterForm
          token={token}
          onDone={async (qr) => {
            await refresh().catch((err) => setError(err.message));
            go("/products");
            setLabel(qr);
          }}
          onError={setError}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Products"
        actions={
          manufacturer ? (
            <a className="btn primary" href="#/products/new">
              Register a laptop
            </a>
          ) : null
        }
      />
      <ErrorNote>{error}</ErrorNote>
      <section className="panel flush">
        <div className="toolbar">
          <label className="field">
            Search
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Box, serial, seal or product ID" />
          </label>
          {manufacturer ? (
            <div className="choices" role="group" aria-label="Filter by holder">
              {FILTERS.map((item) => (
                <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)}>
                  {item}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <p className="toolbar-count" role="status">
          {labels ? plural(rows.length, "laptop") : "Loading laptops…"}
        </p>
        {rows.length ? (
          <table className="list">
            <thead>
              <tr>
                <th>Box ID</th>
                <th>Laptop serial</th>
                <th>Seal ID</th>
                <th>Holder</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.product_uid}>
                  <td data-label="Box ID">
                    <strong className="mono">{row.box_serial}</strong>
                  </td>
                  <td data-label="Laptop serial" className="mono">
                    {row.serial_number}
                  </td>
                  <td data-label="Seal ID" className="mono">
                    {row.seal_id}
                  </td>
                  <td data-label="Holder">
                    {row.status === "Held by you" ? <Status tone="mine">You</Status> : roleLabel(row.custodian)}
                    {row.warehouse_id != null ? <span className="small">Warehouse {row.warehouse_id}</span> : null}
                  </td>
                  <td>
                    <div className="actions">
                      <button className="btn small-btn" type="button" onClick={() => openQr(row.product_uid)} aria-label={`Show QR label for box ${row.box_serial}`}>
                        Show QR
                      </button>
                      <a className="btn small-btn" href={`#/history/${row.product_uid}`} aria-label={`History of box ${row.box_serial}`}>
                        History
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {labels && !rows.length ? <p className="toolbar-count">{query || filter !== "All" ? "Nothing matches. Change the search or filter." : "Laptops appear here once you hold one."}</p> : null}
      </section>
      {qrDialog}
    </>
  );
}

function RegisterForm({ token, onDone, onError }) {
  const [batches, setBatches] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [batchId, setBatchId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [serial, setSerial] = useState("");
  const [box, setBox] = useState("");
  const [seal, setSeal] = useState("");
  const [gps, setGps] = useState(GPS_NOT_REQUESTED);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api("/batches", { token }), api("/warehouses", { token })])
      .then(([batchRows, warehouseRows]) => {
        if (cancelled) return;
        setBatches(batchRows || []);
        setWarehouses(warehouseRows || []);
        if (batchRows?.[0]) setBatchId(String(batchRows[0].batch_id));
        if (warehouseRows?.[0]) setWarehouseId(String(warehouseRows[0].warehouse_id));
        setLoaded(true);
      })
      .catch((err) => {
        if (!cancelled) onError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token, onError]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    onError("");
    try {
      const created = await api("/products", {
        method: "POST",
        token,
        idempotencyKey: newIdempotencyKey(),
        body: {
          batch_id: Number(batchId),
          warehouse_id: Number(warehouseId),
          serial_number: serial,
          box_serial: box,
          seal_id: seal,
          gps,
        },
      });
      const polled = await pollOperation(token, created.operation_uid);
      if (polled.status === "CONFIRMED" && created.product_uid) {
        let qr = null;
        try {
          qr = await api(`/products/${created.product_uid}/qr`, { token });
        } catch {
          qr = created.qr_payload
            ? {
                product_uid: created.product_uid,
                qr_payload: created.qr_payload,
                serial_number: serial,
                box_serial: box,
                seal_id: seal,
              }
            : null;
        }
        await onDone(qr);
      } else {
        onError(`Registration is ${operationLabel(polled.status)}${polled.error_code ? ` (${polled.error_code})` : ""}. Check Products before you try again.`);
      }
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel form" onSubmit={submit}>
      <div className="form-grid">
        <label className="field">
          Laptop serial
          <input value={serial} onChange={(event) => setSerial(event.target.value)} autoComplete="off" required />
        </label>
        <label className="field">
          Box ID
          <input value={box} onChange={(event) => setBox(event.target.value)} autoComplete="off" required />
        </label>
        <label className="field">
          Seal ID
          <input value={seal} onChange={(event) => setSeal(event.target.value)} autoComplete="off" required />
        </label>
        <label className="field">
          Model and batch
          <select value={batchId} onChange={(event) => setBatchId(event.target.value)} required>
            {batches.map((batch) => (
              <option key={batch.batch_id} value={batch.batch_id}>
                {batch.brand} {batch.model_name}, {batch.batch_number}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Warehouse
          <select value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} required>
            {warehouses.map((warehouse) => (
              <option key={warehouse.warehouse_id} value={warehouse.warehouse_id}>
                {warehouse.warehouse_name} ({warehouse.warehouse_code})
              </option>
            ))}
          </select>
        </label>
      </div>
      <GpsField value={gps} onChange={setGps} />
      {loaded && (!batches.length || !warehouses.length) ? (
        <ErrorNote>Your organization needs a batch and a warehouse before it can register laptops.</ErrorNote>
      ) : null}
      <button className="btn primary" type="submit" disabled={busy || !batches.length || !warehouses.length}>
        {busy ? "Registering…" : "Register laptop"}
      </button>
    </form>
  );
}
