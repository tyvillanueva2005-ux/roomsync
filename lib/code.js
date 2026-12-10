// Household join codes: 6 characters, leaving out look-alikes (0/O, 1/I).
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

// Clean up a typed code: uppercase, drop spaces/dashes, and read 0 as O and 1 as I.
export function normalizeCode(input) {
  return String(input ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/0/g, "O")
    .replace(/1/g, "I");
}

export function isValidCode(code) {
  return /^[A-Z2-9]{6}$/.test(code);
}
