import { useSearchParams } from 'react-router';
import { today } from '../localTime.ts';
import { getPresets, type Period } from './periods.ts';

/** Keeps the choices in the address, so going back returns to the same view. */
export function usePeriodInAddress() {
  const [searchParams, setSearchParams] = useSearchParams();
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';
  const period: Period =
    isDate(from) && isDate(to) && from <= to ? { from, to } : getPresets(today()).month;

  function setInAddress(changes: Record<string, string>) {
    setSearchParams((current) => ({ ...Object.fromEntries(current), ...changes }), {
      replace: true,
    });
  }

  return { period, searchParams, setInAddress };
}

function isDate(text: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text));
}
