import { useEffect, useState } from "react";
import { api } from "../api.js";
import VerifyResult from "../components/VerifyResult.jsx";
import { Empty, ErrorNote, PageHeader } from "../components/Ui.jsx";

export default function HistoryPage({ token, productUid }) {
  const [labels, setLabels] = useState([]);
  const [query, setQuery] = useState(productUid || "");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api("/labels", { token })
      .then((rows) => {
        if (cancelled) return;
        setLabels(rows || []);
        const linked = (rows || []).find((row) => row.product_uid === productUid);
        if (linked) setQuery((current) => (current === productUid ? linked.box_serial || current : current));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, productUid]);

  async function load(value) {
    const typed = value.trim();
    if (!typed) return;
    const match = labels.find((row) => row.box_serial === typed || row.serial_number === typed || row.product_uid === typed);
    setBusy(true);
    setError("");
    try {
      setResult(await api(`/products/${encodeURIComponent(match?.product_uid || typed)}/provenance`, { token }));
    } catch (err) {
      setResult(null);
      setError(err.status === 404 ? `No laptop found for “${typed}”. Check the box ID and try again.` : err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (productUid) load(productUid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productUid, token]);

  return (
    <>
      <PageHeader title="History">Every signed event for one laptop, with the hashes that link them.</PageHeader>
      <form
        className="panel narrow"
        onSubmit={(event) => {
          event.preventDefault();
          load(query);
        }}
      >
        <label htmlFor="history-query">Box ID, serial or product ID</label>
        <div className="inline-form">
          <input id="history-query" value={query} onChange={(event) => setQuery(event.target.value)} list="history-products" autoComplete="off" />
          <datalist id="history-products">
            {labels.map((row) => (
              <option key={row.product_uid} value={row.box_serial || row.serial_number} />
            ))}
          </datalist>
          <button className="btn primary" type="submit" disabled={busy || !query.trim()}>
            {busy ? "Loading…" : "Show history"}
          </button>
        </div>
      </form>
      <ErrorNote>{error}</ErrorNote>
      {result ? <VerifyResult result={result} full /> : null}
      {!result && !error && !busy ? (
        <section className="panel">
          <Empty title="No laptop selected">Enter a box ID above, or open a laptop from Products.</Empty>
        </section>
      ) : null}
    </>
  );
}
