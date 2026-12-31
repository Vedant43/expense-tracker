const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** 150000 becomes "₹1,50,000". */
export function formatRupees(amount: number): string {
  return rupees.format(amount);
}

const plainAmount = new Intl.NumberFormat('en-IN');
const shortAmount = new Intl.NumberFormat('en-IN', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** 150000 becomes "1,50,000", for a column that is known to hold rupees. */
export function formatNumber(amount: number): string {
  return plainAmount.format(amount);
}

/** Fits a calendar square: 1499 becomes "1,499" and 12500 becomes "12.5K". */
export function formatCalendarAmount(amount: number): string {
  return (Math.abs(amount) < 10_000 ? plainAmount : shortAmount).format(amount);
}

function formatDate(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', ...options });
}

/** "2026-01" becomes "January 2026". */
export function formatMonth(month: string): string {
  return formatDate(`${month}-01`, { month: 'long', year: 'numeric' });
}

/** "2026-01" becomes "Jan". */
export function formatShortMonth(month: string): string {
  return formatDate(`${month}-01`, { month: 'short' });
}

/** "2026-01-31" becomes "31 Jan 2026". */
export function formatShortDay(day: string): string {
  return formatDate(day, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "2026-01-31" becomes "Sat". */
export function formatShortWeekday(day: string): string {
  return formatDate(day, { weekday: 'short' });
}

/** "2026-01-31" becomes "Saturday, 31 January 2026". */
export function formatDay(day: string): string {
  return formatDate(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
