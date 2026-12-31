const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** 150000 becomes "₹1,50,000". */
export function formatRupees(amount: number): string {
  return rupees.format(amount);
}

const shortRupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** For tight spaces. 150000 becomes "₹1.5L". */
export function formatShortRupees(amount: number): string {
  return shortRupees.format(amount);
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

/** "2026-01-31" becomes "Saturday, 31 January 2026". */
export function formatDay(day: string): string {
  return formatDate(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
