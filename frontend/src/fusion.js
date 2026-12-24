export function supportPoints(score) {
  return Math.round(Number(score || 0) * 100);
}

export const CAUSE_COPY = {
  CLONED_QR: "Copied QR code",
  DEVICE_OR_PACKAGE_SUBSTITUTION: "Box or seal swap",
  DIVERSION_OR_GRAY_MARKET: "Diverted from its route",
  RECORD_TAMPERING: "Record was altered",
  PROCESS_RECORDING_GAP: "Missing paperwork",
};
