import { useSearchParams } from 'react-router';
import { currentMonth } from '../localTime.ts';

/** Keeps the chosen month in the address, so going back returns to it. */
export function useMonthInAddress(): [string, (month: string) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('month') ?? '';
  const isMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(requested);

  function setMonth(month: string) {
    setSearchParams(
      (current) => {
        current.set('month', month);
        return current;
      },
      { replace: true },
    );
  }

  return [isMonth ? requested : currentMonth(), setMonth];
}
