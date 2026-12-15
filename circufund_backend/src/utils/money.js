// Money is always INTEGER CENTAVOS (PHP 1.00 = 100). Pesos are only used in messages.

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Format integer centavos as Philippine Peso, e.g. 150000 -> "₱1,500.00". */
function formatPeso(centavos) {
  const value = Number(centavos);
  return pesoFormatter.format(Number.isFinite(value) ? value / 100 : 0);
}

module.exports = { formatPeso };
