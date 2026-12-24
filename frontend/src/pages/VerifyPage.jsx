import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { GPS_NOT_REQUESTED } from "../gps.js";
import GpsField from "../components/GpsField.jsx";
import QrScanner from "../components/QrScanner.jsx";
import { Empty, ErrorNote, PageHeader } from "../components/Ui.jsx";
import VerifyResult from "../components/VerifyResult.jsx";

export default function VerifyPage({ token = null, initialCode = "", onInitialCodeUsed }) {
  const [query, setQuery] = useState(initialCode);
  const [gps, setGps] = useState(GPS_NOT_REQUESTED);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const started = useRef(false);
  const resultRef = useRef(null);

  async function verify(raw) {
    const text = (typeof raw === "string" ? raw : query).trim();
    if (!text) return;
    setBusy(true);
    setError("");
    const body = text.startsWith("tt:v1:")
      ? { qr_payload: text, gps }
      : text.includes("-") && text.length > 20
        ? { product_uid: text, gps }
        : { token: text, gps };
    try {
      setResult(await api("/public/verify", { method: "POST", body, token }));
      // On a phone the result sits below the form, so bring it into view.
      if (window.matchMedia("(max-width: 900px)").matches) {
        window.setTimeout(() => resultRef.current?.scrollIntoView({ block: "start" }), 0);
      }
    } catch (err) {
      setResult(null);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // A code typed on the home page is checked once on arrival. The ref stops a second scan being recorded.
  useEffect(() => {
    if (!initialCode || started.current) return;
    started.current = true;
    onInitialCodeUsed?.();
    verify(initialCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <PageHeader title="Verify a laptop">Scan the label, then compare the box and seal in front of you with the record.</PageHeader>
      <div className="split">
        <section className="panel">
          <QrScanner
            disabled={busy}
            onScan={(text) => {
              setQuery(text);
              verify(text);
            }}
          />
          <form
            className="or-type"
            onSubmit={(event) => {
              event.preventDefault();
              verify();
            }}
          >
            <label htmlFor="verify-code">Or enter the product ID or QR text</label>
            <input id="verify-code" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" spellCheck="false" />
            <button className="btn primary wide" type="submit" disabled={busy || !query.trim()}>
              {busy ? "Checking…" : "Check record"}
            </button>
          </form>
          <GpsField value={gps} onChange={setGps} />
        </section>
        <section ref={resultRef} className="result" aria-live="polite" aria-busy={busy}>
          <ErrorNote>{error}</ErrorNote>
          {result ? <VerifyResult result={result} /> : null}
          {!result && !error ? (
            <div className="panel">
              <Empty title={busy ? "Checking the record…" : "The result appears here"}>
                {busy ? null : "You will see whether the signed record holds, which box and seal to expect, and any reason to stop."}
              </Empty>
            </div>
          ) : null}
        </section>
      </div>
    </>
  );
}
