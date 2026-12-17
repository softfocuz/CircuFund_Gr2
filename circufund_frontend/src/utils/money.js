const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPeso(centavos) {
  const value = Number(centavos);
  return pesoFormatter.format(Number.isFinite(value) ? value / 100 : 0);
}

export function formatSignedPeso(centavos, sign) {
  const symbol = sign > 0 ? "+" : sign < 0 ? "−" : "";
  return `${symbol}${formatPeso(Math.abs(centavos))}`;
}

export function toCentavos(input) {
  if (input === null || input === undefined || input === "") return NaN;
  const cleaned = String(input).replace(/[₱,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return NaN;
  const [whole, fraction = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function toPesoInput(centavos) {
  if (centavos === null || centavos === undefined || centavos === "") return "";
  return (Number(centavos) / 100).toFixed(2);
}
