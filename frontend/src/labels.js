// Plain-language names for the codes the API returns.

export const ROLE = { MANUFACTURER: "Manufacturer", DISTRIBUTOR: "Distributor", RETAILER: "Retailer" };

const TRANSFER = {
  INITIATED: "Waiting for receipt",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  FAILED: "Failed",
};

const CHAIN = {
  CONFIRMED: "Confirmed on chain",
  PENDING: "Waiting for the chain",
  SUBMITTED: "Waiting for the chain",
  FAILED: "Chain write failed",
  RECONCILIATION_REQUIRED: "Needs a chain check",
  LEGACY_UNVERIFIED: "Imported, not on chain",
};

const EVENT = {
  PRODUCT_REGISTERED: "Registered",
  TRANSFER_INITIATED: "Shipment sent",
  TRANSFER_ACCEPTED: "Shipment accepted",
  TRANSFER_REJECTED: "Shipment rejected",
  TRANSFER_CANCELLED: "Shipment cancelled",
};

const RULE = {
  IMPOSSIBLE_TRAVEL: "Seen in two places too far apart",
  DUPLICATE_BURST: "Burst of scans from several devices",
  CONCURRENT_RECEIPT_CONFLICT: "Received in two places at once",
  BOX_MISMATCH: "Wrong box ID",
  SEAL_ID_MISMATCH: "Wrong seal ID",
  SERIAL_MISMATCH: "Wrong laptop serial",
  UNEXPECTED_SEAL_BROKEN: "Seal broken without a reason",
  CUSTODY_MISMATCH: "Held by the wrong organization",
  HANDOVER_MISMATCH: "Handover did not match",
  CUSTODY_DOCUMENTATION_GAP: "Handover record is missing",
  INTERRUPTED_OPERATION: "An operation was interrupted",
  INDEPENDENT_CORROBORATION: "Confirmed by a second source",
  CONSISTENCY_CHECK: "Consistency check",
  ANCHOR_MISMATCH: "Record does not match the blockchain",
  SOLD_REENTRY: "Sold laptop is back in the chain",
};

const CHECK = {
  MATCH: "Matches",
  MATCHED: "Matches",
  MISMATCH: "Does not match",
  MISMATCHED: "Does not match",
  NOT_CHECKED: "Not checked",
  PENDING: "Not inspected yet",
  INTACT: "Intact",
  BROKEN: "Broken",
  MISSING: "Missing",
  UNKNOWN: "Unknown",
  UNAVAILABLE: "Could not be checked",
};

const GPS = {
  CAPTURED: "Location recorded",
  DENIED: "Location refused",
  UNAVAILABLE: "Location unavailable",
  NOT_REQUESTED: "No location",
};

const OPERATION = {
  CONFIRMED: "confirmed",
  FAILED: "failed",
  PENDING: "still waiting for the chain",
  SUBMITTED: "still waiting for the chain",
  RECONCILIATION_REQUIRED: "unclear, and needs a chain check",
};

// An unknown code still reads as words, so nothing new from the API is hidden.
function readable(map, code) {
  if (!code) return "Unknown";
  if (map[code]) return map[code];
  const text = String(code).replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const roleLabel = (code) => (code ? readable(ROLE, code) : "Unknown");
export const chainLabel = (code) => readable(CHAIN, code);
export const eventLabel = (code) => readable(EVENT, code);
export const ruleLabel = (code) => readable(RULE, code);
export const checkLabel = (code) => readable(CHECK, code);
export const gpsLabel = (code) => readable(GPS, code || "NOT_REQUESTED");
export const operationLabel = (code) => OPERATION[code] || readable({}, code).toLowerCase();

export function checkTone(code) {
  if (["MATCH", "MATCHED", "INTACT"].includes(code)) return "ok";
  if (["MISMATCH", "MISMATCHED", "BROKEN", "MISSING"].includes(code)) return "bad";
  return "";
}

/** The API marks any transfer past its date as expired, even one already accepted. */
export function isExpired(row) {
  return Boolean(row?.expired) && row.transfer_status === "INITIATED";
}

export function transferState(row) {
  if (isExpired(row)) return { label: "Expired", tone: "bad" };
  const tone = { INITIATED: "wait", ACCEPTED: "ok", REJECTED: "bad", CANCELLED: "", FAILED: "bad" }[row?.transfer_status];
  return { label: readable(TRANSFER, row?.transfer_status), tone: tone || "" };
}

export function cleanName(value) {
  return String(value || "")
    .replace(/\s*\(demo\)/gi, "")
    .replace(/\bdemo\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function plural(count, one, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

export function formatDate(value) {
  if (!value) return "Unknown date";
  const text = String(value);
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return text;
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** One open alert per box: the newest incident wins. Used by the menu count, overview and alert list. */
export function openAlerts(rows) {
  const seen = new Set();
  return (rows || []).filter((row) => {
    if (row.status !== "OPEN" && row.status !== "UNDER_REVIEW") return false;
    const key = row.box_serial || row.product_uid;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
