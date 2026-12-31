/** This device's clock time, "YYYY-MM-DDTHH:MM:SS". */
export function localNow(): string {
  const now = new Date();
  const shifted = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 19);
}

/** "YYYY-MM-DD" */
export function today(): string {
  return localNow().slice(0, 10);
}

/** "YYYY-MM" */
export function currentMonth(): string {
  return localNow().slice(0, 7);
}
