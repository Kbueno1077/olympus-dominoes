/** Pip ink for the optional colored-pips look. Blank faces have no pips. */
export const PIP_COLORS: Record<number, string> = {
  1: "#086578",
  2: "#B84A0C",
  3: "#3B7A28",
  4: "#6B241E",
  5: "#2A6A9E",
  6: "#145228",
  7: "#122C62",
  8: "#8F6A00",
  9: "#4E2278",
};

const STORAGE_KEY = "olympus-play-3d-colored-pips";

export function readColoredPips(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveColoredPips(enabled: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // The table still uses the choice for this visit.
  }
}
