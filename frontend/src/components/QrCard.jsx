import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { copyText } from "../copy.js";

export default function QrCard({ payload, serial, box, seal, onClose }) {
  const canvasRef = useRef(null);
  const [copied, setCopied] = useState("");

  useEffect(() => {
    if (!payload || !canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, payload, { width: 220, margin: 1 }).catch(() => {});
  }, [payload]);

  if (!payload) return null;

  return (
    <div className="qr-card">
      <canvas ref={canvasRef} role="img" aria-label={`QR code for box ${box}`} />
      <dl>
        <dt>Serial</dt>
        <dd className="mono">{serial}</dd>
        <dt>Box ID</dt>
        <dd className="mono">{box}</dd>
        <dt>Seal ID</dt>
        <dd className="mono">{seal}</dd>
      </dl>
      <div className="actions no-print">
        <button type="button" className="btn" onClick={() => copyText(payload).then(() => setCopied("qr"))}>
          {copied === "qr" ? "Copied" : "Copy QR text"}
        </button>
        <button type="button" className="btn" onClick={() => window.print()}>
          Print label
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
