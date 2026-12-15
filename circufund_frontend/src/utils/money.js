// All money values in CircuFund are stored and transmitted as INTEGER CENTAVOS
// (PHP 1.00 = 100). This avoids floating-point rounding errors. Convert to pesos
// only for display, and convert user input back to centavos before sending it.

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Format integer centavos as Philippine Peso, e.g. 150000 -> "₱1,500.00". */
export function formatPeso(centavos) {
  const value = Number(centavos);
  return pesoFormatter.format(Number.isFinite(value) ? value / 100 : 0);
}

/** Same as formatPeso but with an explicit + / − sign. */
export function formatSignedPeso(centavos, sign) {
  const symbol = sign > 0 ? "+" : sign < 0 ? "−" : "";
  return `${symbol}${formatPeso(Math.abs(centavos))}`;
}

/** Convert a peso amount typed by the user ("1,500.50") to integer centavos. Returns NaN when invalid. */
export function toCentavos(input) {
  if (input === null || input === undefined || input === "") return NaN;
  const cleaned = String(input).replace(/[₱,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return NaN;
  const [whole, fraction = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

/** Convert centavos to a plain peso string for form inputs, e.g. 150000 -> "1500.00". */
export function toPesoInput(centavos) {
  if (centavos === null || centavos === undefined || centavos === "") return "";
  return (Number(centavos) / 100).toFixed(2);
}
