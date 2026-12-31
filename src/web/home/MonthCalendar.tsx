import type { DaySpending } from '../../shared/api.ts';
import { formatCalendarAmount, formatDay, formatRupees } from '../format.ts';
import { localNow } from '../localTime.ts';
import { datesOf, spendingLevel, weekdayOf } from './calendar.ts';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface MonthCalendarProps {
  month: string;
  days: DaySpending[];
  selectedDate: string;
  onSelect: (date: string) => void;
}

export function MonthCalendar({ month, days, selectedDate, onSelect }: MonthCalendarProps) {
  const dates = datesOf(month);
  const today = localNow().slice(0, 10);
  const spendingByDate = new Map(days.map(({ date, spending }) => [date, spending]));

  return (
    <section className="calendar" aria-label="Spending by day">
      {WEEKDAYS.map((weekday) => (
        <span key={weekday} className="calendar-weekday" aria-hidden="true">
          {weekday}
        </span>
      ))}
      {dates.map((date, index) => {
        const spending = spendingByDate.get(date);
        return (
          <button
            key={date}
            className="calendar-day"
            style={index === 0 ? { gridColumnStart: weekdayOf(date) + 1 } : undefined}
            data-sunday={weekdayOf(date) === 0}
            disabled={date > today}
            aria-pressed={date === selectedDate}
            aria-label={`${formatDay(date)}: ${formatRupees(spending ?? 0)} spent`}
            onClick={() => onSelect(date)}
          >
            <span className="calendar-date">{index + 1}</span>
            {spending !== undefined && (
              <span className="calendar-amount" data-level={spendingLevel(spending, days)}>
                {formatCalendarAmount(spending)}
              </span>
            )}
          </button>
        );
      })}
    </section>
  );
}
