/** Keeps only what belongs to a pt-BR amount while it is being typed: no leading zeros, one comma, two decimals. */
export function cleanMoneyText(raw: string) {
  let text = raw.replace(/[^\d.,]/g, '');
  // "1,234.56" pasted from an English source.
  if (/^\d{1,3}(,\d{3})+\.\d{0,2}$/.test(text)) text = text.replace(/,/g, '').replace('.', ',');
  const comma = text.indexOf(',');
  if (comma >= 0) text = `${text.slice(0, comma)},${text.slice(comma + 1).replace(/\D/g, '').slice(0, 2)}`;
  return text.replace(/^0+(?=\d)/, '');
}

/** "150", "150,5", "1.234,56", "R$ 1.234,56" and "150.50" to a number; null when there is no amount. */
export function parseMoney(raw: string): number | null {
  const text = cleanMoneyText(raw);
  if (!/\d/.test(text)) return null;
  if (text.includes(',')) return Number(text.replace(/\./g, '').replace(',', '.'));
  const dots = text.split('.');
  // A single dot is a decimal point unless it separates thousands ("1.234").
  if (dots.length === 2 && (dots[1].length < 3 || /^0?$/.test(dots[0]))) return Number(`${dots[0] || 0}.${dots[1].slice(0, 2)}`);
  return Number(dots.join(''));
}

const amount = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatMoney(value: number | string | null | undefined) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '';
  return amount.format(Number(value));
}
