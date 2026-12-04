/** Formatação em pt-BR usada nas telas da carteira. */

/** R$ 1.234,56 (centavos inteiros vindos da API). */
export function money(cents: number): string {
  const [integer, decimal] = (Math.abs(cents) / 100).toFixed(2).split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${cents < 0 ? '-' : ''}R$ ${grouped},${decimal}`;
}

export const plural = (n: number | string) => (String(n) === '1' ? 'cota' : 'cotas');

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

/** "01/12/2026, 14:32" */
export function dateTime(value: unknown): string | null {
  return parseDate(value)?.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) ?? null;
}

export function dateOnly(value: unknown): string | null {
  return parseDate(value)?.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) ?? null;
}

/** Saudação pelo horário do aparelho. */
export function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 5) return 'Boa noite';
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** Encurta identificadores longos (hash da transação): 0x1234…abcd */
export function shorten(value: string, size = 6): string {
  return value.length > size * 2 + 1 ? `${value.slice(0, size)}…${value.slice(-4)}` : value;
}
