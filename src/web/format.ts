const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** 150000 becomes "₹1,50,000". */
export function formatRupees(amount: number): string {
  return rupees.format(amount);
}
