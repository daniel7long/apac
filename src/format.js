export const num = (x) => Math.round(x).toLocaleString("en-US");
export const pct = (part, whole, d = 1) => `${((100 * part) / whole).toFixed(d)}%`;
export const hourLabel = (h) => `${String(h).padStart(2, "0")}:00`;
