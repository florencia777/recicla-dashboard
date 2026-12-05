const kgFormat = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const percentFormat = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatKg(n: number): string {
  return kgFormat.format(n);
}

export function formatPercent(n: number): string {
  return `${percentFormat.format(n)}%`;
}